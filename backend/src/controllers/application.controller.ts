import crypto from "node:crypto";
import {
  ApplyJobSchema,
  BulkUpdateApplicationStatusSchema,
  UpdateApplicationStatusSchema,
  WithdrawApplicationSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Application } from "../models/Application.js";
import { Candidate, type ICandidate } from "../models/Candidate.js";
import { College } from "../models/College.js";
import { Job } from "../models/Job.js";
import { Offer } from "../models/Offer.js";
import { User } from "../models/User.js";
import { recordAudit } from "../services/audit.service.js";
import { evaluateCandidateEligibility } from "../services/eligibility.service.js";
import { notifyUser } from "../services/notification.service.js";
import {
  assertValidObjectId,
  isMongoDuplicateError,
  parsePagination,
  resolveTenantObjectId,
} from "../utils/http.js";

function generateApplicationCode(): string {
  return `APP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

async function resolveStudentCandidate(
  collegeId: Types.ObjectId,
  userId: string
): Promise<ICandidate | null> {
  const user = await User.findById(userId).select("email").lean();
  return Candidate.findOne({
    collegeId,
    $or: [
      { userId: new Types.ObjectId(userId) },
      ...(user?.email ? [{ email: user.email }] : []),
    ],
  });
}

export async function applyToJob(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = ApplyJobSchema.parse(req.body);
  const jobId = assertValidObjectId(input.jobId, "jobId");

  const candidate =
    req.user?.role === "STUDENT"
      ? await resolveStudentCandidate(collegeId, req.user.userId)
      : input.candidateId
        ? await Candidate.findOne({
            _id: assertValidObjectId(input.candidateId, "candidateId"),
            collegeId,
          })
        : null;

  if (!candidate) {
    throw new AppError(404, "Candidate profile not found.", "CANDIDATE_NOT_FOUND");
  }

  const [job, college, activeOffersCount, existingApp] = await Promise.all([
    Job.findOne({ _id: jobId, collegeId }).lean(),
    College.findById(collegeId).select("placementPolicy").lean(),
    Offer.countDocuments({
      collegeId,
      candidateId: candidate._id,
      status: mongoose.trusted({ $in: ["ISSUED", "ACCEPTED"] }),
    }),
    Application.findOne({
      collegeId,
      jobId,
      candidateId: candidate._id,
    }).lean(),
  ]);

  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }

  if (existingApp) {
    throw new AppError(
      409,
      "Candidate has already applied to this job.",
      "DUPLICATE_APPLICATION"
    );
  }

  const eligibility = evaluateCandidateEligibility(candidate, job, {
    checkPublished: true,
    checkDeadline: true,
    requireProfileVerificationPolicy:
      college?.placementPolicy?.requireProfileVerification ?? false,
    activeOffersCount,
    maxOffersPerStudent: college?.placementPolicy?.maxOffersPerStudent,
  });

  if (!eligibility.eligible) {
    res.status(400).json({
      error: "INELIGIBLE",
      message: "Candidate does not meet job eligibility criteria.",
      reasons: eligibility.reasons,
      eligibility,
    });
    return;
  }

  try {
    const application = await Application.create({
      collegeId,
      applicationCode: generateApplicationCode(),
      jobId,
      driveId: input.driveId
        ? assertValidObjectId(input.driveId, "driveId")
        : null,
      candidateId: candidate._id,
      companyId: job.companyId,
      status: "APPLIED",
      eligibilitySnapshot: eligibility,
      appliedAt: new Date(),
      stageHistory: [
        {
          fromStatus: null,
          toStatus: "APPLIED",
          remarks: "Application submitted",
          changedBy: new Types.ObjectId(req.user!.userId),
          changedAt: new Date(),
        },
      ],
    });

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "APPLICATION_SUBMITTED",
      entityType: "Application",
      entityId: application._id.toString(),
      metadata: {
        jobId: jobId.toString(),
        candidateId: candidate._id.toString(),
      },
      ipAddress: req.ip,
    });

    res.status(201).json({ application });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "Candidate has already applied to this job.",
        "DUPLICATE_APPLICATION"
      );
    }
    throw err;
  }
}

export async function listApplications(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);

  const filter: Record<string, unknown> = { collegeId };

  if (req.user?.role === "STUDENT") {
    const candidate = await resolveStudentCandidate(collegeId, req.user.userId);
    if (!candidate) {
      res.status(200).json({ items: [], total: 0, page, limit });
      return;
    }
    filter.candidateId = candidate._id;
  } else if (
    typeof req.query.candidateId === "string" &&
    Types.ObjectId.isValid(req.query.candidateId)
  ) {
    filter.candidateId = new Types.ObjectId(req.query.candidateId);
  }

  if (
    typeof req.query.jobId === "string" &&
    Types.ObjectId.isValid(req.query.jobId)
  ) {
    filter.jobId = new Types.ObjectId(req.query.jobId);
  }
  if (
    typeof req.query.driveId === "string" &&
    Types.ObjectId.isValid(req.query.driveId)
  ) {
    filter.driveId = new Types.ObjectId(req.query.driveId);
  }
  if (typeof req.query.status === "string" && req.query.status.trim()) {
    filter.status = req.query.status.trim().toUpperCase();
  }

  const [items, total] = await Promise.all([
    Application.find(filter)
      .populate("candidateId", "candidateCode fullName email branch cgpa passingYear")
      .populate("jobId", "jobCode title status location")
      .populate("companyId", "name companyCode")
      .sort({ appliedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Application.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}

export async function withdrawApplication(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "application ID");
  const { remarks } = WithdrawApplicationSchema.parse(req.body ?? {});

  const application = await Application.findOne({ _id: id, collegeId });
  if (!application) {
    throw new AppError(404, "Application not found.", "APPLICATION_NOT_FOUND");
  }

  if (req.user?.role === "STUDENT") {
    const candidate = await resolveStudentCandidate(collegeId, req.user.userId);
    if (!candidate || candidate._id.toString() !== application.candidateId.toString()) {
      throw new AppError(403, "Access denied.", "FORBIDDEN");
    }
  }

  if (["PLACED", "REJECTED", "WITHDRAWN"].includes(application.status)) {
    throw new AppError(
      409,
      `Cannot withdraw application in ${application.status} status.`,
      "INVALID_STAGE_TRANSITION"
    );
  }

  const oldStatus = application.status;
  application.status = "WITHDRAWN";
  application.stageHistory.push({
    fromStatus: oldStatus,
    toStatus: "WITHDRAWN",
    remarks: remarks ?? "Withdrawn by candidate",
    changedBy: new Types.ObjectId(req.user!.userId),
    changedAt: new Date(),
  });
  await application.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "APPLICATION_WITHDRAWN",
    entityType: "Application",
    entityId: application._id.toString(),
    metadata: { fromStatus: oldStatus },
    ipAddress: req.ip,
  });

  res.status(200).json({ application });
}

export async function updateApplicationStatus(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "application ID");
  const input = UpdateApplicationStatusSchema.parse(req.body);

  const application = await Application.findOne({ _id: id, collegeId });
  if (!application) {
    throw new AppError(404, "Application not found.", "APPLICATION_NOT_FOUND");
  }

  if (["WITHDRAWN", "PLACED"].includes(application.status)) {
    throw new AppError(
      409,
      `Cannot transition application from ${application.status}.`,
      "INVALID_STAGE_TRANSITION"
    );
  }

  const oldStatus = application.status;
  application.status = input.status;
  application.stageHistory.push({
    fromStatus: oldStatus,
    toStatus: input.status,
    remarks: input.remarks,
    changedBy: new Types.ObjectId(req.user!.userId),
    changedAt: new Date(),
  });
  await application.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "APPLICATION_STATUS_UPDATED",
    entityType: "Application",
    entityId: application._id.toString(),
    metadata: { fromStatus: oldStatus, toStatus: input.status },
    ipAddress: req.ip,
  });

  if (input.status === "SHORTLISTED" || input.status === "SELECTED") {
    const [candidate, job] = await Promise.all([
      Candidate.findById(application.candidateId).select("userId").lean(),
      Job.findById(application.jobId).select("title").lean(),
    ]);
    await notifyUser({
      collegeId,
      userId: candidate?.userId,
      title: `Application ${input.status}: ${job?.title ?? "Job"}`,
      message: `Your application (${application.applicationCode}) has been marked as ${input.status}.`,
      type: `APPLICATION_${input.status}`,
      metadata: { applicationId: application._id.toString() },
      sendEmail: true,
    });
  }

  res.status(200).json({ application });
}

export async function bulkUpdateApplicationStatus(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = BulkUpdateApplicationStatusSchema.parse(req.body);

  const objectIds = input.applicationIds.map((id) =>
    assertValidObjectId(id, "applicationId")
  );
  const applications = await Application.find({
    _id: mongoose.trusted({ $in: objectIds }),
    collegeId,
  });

  let updatedCount = 0;
  for (const appDoc of applications) {
    if (["WITHDRAWN", "PLACED"].includes(appDoc.status)) {
      continue;
    }
    const oldStatus = appDoc.status;
    appDoc.status = input.status;
    appDoc.stageHistory.push({
      fromStatus: oldStatus,
      toStatus: input.status,
      remarks: input.remarks,
      changedBy: new Types.ObjectId(req.user!.userId),
      changedAt: new Date(),
    });
    await appDoc.save();
    updatedCount += 1;

    if (input.status === "SHORTLISTED") {
      const candidate = await Candidate.findById(appDoc.candidateId)
        .select("userId")
        .lean();
      await notifyUser({
        collegeId,
        userId: candidate?.userId,
        title: "Application Shortlisted",
        message: `Your application (${appDoc.applicationCode}) has been shortlisted.`,
        type: "APPLICATION_SHORTLISTED",
        metadata: { applicationId: appDoc._id.toString() },
      });
    }
  }

  res.status(200).json({ updatedCount });
}
