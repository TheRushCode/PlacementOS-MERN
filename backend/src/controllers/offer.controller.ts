import crypto from "node:crypto";
import {
  IssueOfferSchema,
  RespondOfferSchema,
  UpdateJoiningSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Application } from "../models/Application.js";
import { Candidate } from "../models/Candidate.js";
import { Job } from "../models/Job.js";
import { Offer } from "../models/Offer.js";
import { User } from "../models/User.js";
import { recordAudit } from "../services/audit.service.js";
import { notifyUser } from "../services/notification.service.js";
import {
  assertValidObjectId,
  isMongoDuplicateError,
  parsePagination,
  resolveTenantObjectId,
} from "../utils/http.js";

function generateOfferCode(): string {
  return `OFR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function issueOffer(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = IssueOfferSchema.parse(req.body);
  const applicationId = assertValidObjectId(
    input.applicationId,
    "applicationId"
  );

  const application = await Application.findOne({
    _id: applicationId,
    collegeId,
  });
  if (!application) {
    throw new AppError(404, "Application not found.", "APPLICATION_NOT_FOUND");
  }

  if (["REJECTED", "WITHDRAWN"].includes(application.status)) {
    throw new AppError(
      409,
      `Cannot issue offer for application in ${application.status} status.`,
      "INVALID_STAGE_TRANSITION"
    );
  }

  const job = await Job.findById(application.jobId).select("title").lean();

  try {
    const offer = await Offer.create({
      collegeId,
      offerCode: generateOfferCode(),
      applicationId,
      jobId: application.jobId,
      companyId: application.companyId,
      candidateId: application.candidateId,
      roleTitle: input.roleTitle ?? job?.title ?? "Software Engineer",
      ctc: input.ctc,
      stipend: input.stipend ?? null,
      joiningDate: input.joiningDate ? new Date(input.joiningDate) : undefined,
      offerLetterUrl: input.offerLetterUrl,
      status: "ISSUED",
      joiningStatus: "PENDING",
      remarks: input.remarks,
      issuedBy: new Types.ObjectId(req.user!.userId),
    });

    const oldStatus = application.status;
    application.status = "OFFERED";
    application.stageHistory.push({
      fromStatus: oldStatus,
      toStatus: "OFFERED",
      remarks: `Offer ${offer.offerCode} issued (CTC: ${offer.ctc})`,
      changedBy: new Types.ObjectId(req.user!.userId),
      changedAt: new Date(),
    });
    await application.save();

    const candidate = await Candidate.findById(application.candidateId)
      .select("userId")
      .lean();
    await notifyUser({
      collegeId,
      userId: candidate?.userId,
      title: `Offer Issued: ${offer.roleTitle}`,
      message: `Congratulations! You have received an offer (${offer.offerCode}) with CTC ${offer.ctc} LPA.`,
      type: "OFFER_ISSUED",
      metadata: { offerId: offer._id.toString() },
      sendEmail: true,
    });

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "OFFER_ISSUED",
      entityType: "Offer",
      entityId: offer._id.toString(),
      metadata: { offerCode: offer.offerCode, ctc: offer.ctc },
      ipAddress: req.ip,
    });

    res.status(201).json({ offer });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "An offer already exists for this application.",
        "DUPLICATE_OFFER"
      );
    }
    throw err;
  }
}

export async function listOffers(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);

  const filter: Record<string, unknown> = { collegeId };
  if (req.user?.role === "STUDENT") {
    const user = await User.findById(req.user.userId).select("email").lean();
    const candidate = await Candidate.findOne({
      collegeId,
      $or: [
        { userId: new Types.ObjectId(req.user.userId) },
        ...(user?.email ? [{ email: user.email }] : []),
      ],
    })
      .select("_id")
      .lean();
    if (!candidate) {
      res.status(200).json({ items: [], total: 0, page, limit });
      return;
    }
    filter.candidateId = candidate._id;
  }

  if (typeof req.query.status === "string" && req.query.status.trim()) {
    filter.status = req.query.status.trim().toUpperCase();
  }
  if (
    typeof req.query.joiningStatus === "string" &&
    req.query.joiningStatus.trim()
  ) {
    filter.joiningStatus = req.query.joiningStatus.trim().toUpperCase();
  }

  const [items, total] = await Promise.all([
    Offer.find(filter)
      .populate("candidateId", "fullName email candidateCode branch")
      .populate("companyId", "name companyCode")
      .populate("jobId", "title jobCode")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Offer.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}

export async function respondToOffer(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "offer ID");
  const input = RespondOfferSchema.parse(req.body);

  const offer = await Offer.findOne({ _id: id, collegeId });
  if (!offer) {
    throw new AppError(404, "Offer not found.", "OFFER_NOT_FOUND");
  }

  if (req.user?.role === "STUDENT") {
    const user = await User.findById(req.user.userId).select("email").lean();
    const candidate = await Candidate.findById(offer.candidateId)
      .select("userId email")
      .lean();
    const owns =
      candidate &&
      (candidate.userId?.toString() === req.user.userId ||
        (user?.email && candidate.email === user.email));
    if (!owns) {
      throw new AppError(403, "Access denied.", "FORBIDDEN");
    }
  }

  if (offer.status !== "ISSUED") {
    throw new AppError(
      409,
      `Offer has already been responded to (${offer.status}).`,
      "INVALID_OFFER_TRANSITION"
    );
  }

  offer.status = input.decision;
  offer.respondedAt = new Date();
  if (input.remarks) offer.remarks = input.remarks;
  await offer.save();

  const application = await Application.findById(offer.applicationId);
  if (application) {
    const oldStatus = application.status;
    const nextStatus = input.decision === "ACCEPTED" ? "PLACED" : "REJECTED";
    application.status = nextStatus;
    application.stageHistory.push({
      fromStatus: oldStatus,
      toStatus: nextStatus,
      remarks: input.remarks ?? `Offer ${input.decision.toLowerCase()}`,
      changedBy: new Types.ObjectId(req.user!.userId),
      changedAt: new Date(),
    });
    await application.save();
  }

  if (input.decision === "ACCEPTED") {
    await Candidate.findByIdAndUpdate(offer.candidateId, {
      $set: { placementStatus: "PLACED" },
    });

    const candidate = await Candidate.findById(offer.candidateId)
      .select("userId")
      .lean();
    await notifyUser({
      collegeId,
      userId: candidate?.userId,
      title: `Offer Accepted: ${offer.roleTitle}`,
      message: `Your acceptance of offer ${offer.offerCode} has been recorded.`,
      type: "OFFER_ACCEPTED",
      metadata: { offerId: offer._id.toString() },
      sendEmail: true,
    });
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: `OFFER_${input.decision}`,
    entityType: "Offer",
    entityId: offer._id.toString(),
    metadata: { offerCode: offer.offerCode },
    ipAddress: req.ip,
  });

  res.status(200).json({ offer });
}

export async function updateJoiningStatus(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "offer ID");
  const input = UpdateJoiningSchema.parse(req.body);

  const offer = await Offer.findOne({ _id: id, collegeId });
  if (!offer) {
    throw new AppError(404, "Offer not found.", "OFFER_NOT_FOUND");
  }

  if (input.joiningStatus === "JOINED" && offer.status !== "ACCEPTED") {
    throw new AppError(
      409,
      "Joining can only be confirmed for an ACCEPTED offer.",
      "OFFER_NOT_ACCEPTED"
    );
  }

  offer.joiningStatus = input.joiningStatus;
  if (input.joiningStatus === "JOINED") {
    offer.joinedAt = input.actualJoiningDate
      ? new Date(input.actualJoiningDate)
      : new Date();
  }
  if (input.joiningStatus === "REVOKED") {
    offer.status = "REVOKED";
  }
  if (input.remarks) offer.remarks = input.remarks;
  await offer.save();

  if (input.joiningStatus === "JOINED") {
    await Promise.all([
      Candidate.findByIdAndUpdate(offer.candidateId, {
        $set: { placementStatus: "PLACED" },
      }),
      Application.findByIdAndUpdate(offer.applicationId, {
        $set: { status: "PLACED" },
      }),
    ]);
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: `JOINING_${input.joiningStatus}`,
    entityType: "Offer",
    entityId: offer._id.toString(),
    metadata: { offerCode: offer.offerCode },
    ipAddress: req.ip,
  });

  res.status(200).json({ offer });
}
