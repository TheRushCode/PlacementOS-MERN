import {
  CreateInterviewSchema,
  SubmitInterviewFeedbackSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Application } from "../models/Application.js";
import { Candidate } from "../models/Candidate.js";
import { InterviewRound } from "../models/InterviewRound.js";
import { Job } from "../models/Job.js";
import { User } from "../models/User.js";
import { recordAudit } from "../services/audit.service.js";
import { notifyUser } from "../services/notification.service.js";
import {
  assertValidObjectId,
  isMongoDuplicateError,
  parsePagination,
  resolveTenantObjectId,
} from "../utils/http.js";

export async function createInterview(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = CreateInterviewSchema.parse(req.body);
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

  if (["REJECTED", "WITHDRAWN", "PLACED"].includes(application.status)) {
    throw new AppError(
      409,
      `Cannot schedule interview for application in ${application.status} status.`,
      "INVALID_STAGE_TRANSITION"
    );
  }

  const existingCount = await InterviewRound.countDocuments({ applicationId });
  const roundNumber = input.roundNumber ?? existingCount + 1;

  try {
    const interview = await InterviewRound.create({
      collegeId,
      applicationId,
      jobId: application.jobId,
      candidateId: application.candidateId,
      roundNumber,
      roundType: input.roundType,
      scheduledAt: new Date(input.scheduledAt),
      mode: input.mode,
      meetingOrLocation: input.meetingOrLocation,
      interviewerName: input.interviewerName,
      result: "PENDING",
    });

    if (application.status === "APPLIED" || application.status === "SHORTLISTED") {
      const oldStatus = application.status;
      application.status = "INTERVIEWING";
      application.stageHistory.push({
        fromStatus: oldStatus,
        toStatus: "INTERVIEWING",
        remarks: `Round ${roundNumber} (${input.roundType}) scheduled`,
        changedBy: new Types.ObjectId(req.user!.userId),
        changedAt: new Date(),
      });
      await application.save();
    }

    const [candidate, job] = await Promise.all([
      Candidate.findById(application.candidateId).select("userId").lean(),
      Job.findById(application.jobId).select("title").lean(),
    ]);

    await notifyUser({
      collegeId,
      userId: candidate?.userId,
      title: `Interview Scheduled: ${job?.title ?? "Job"}`,
      message: `Round ${roundNumber} (${input.roundType}) scheduled for ${new Date(input.scheduledAt).toISOString()}.`,
      type: "INTERVIEW_SCHEDULED",
      metadata: { interviewId: interview._id.toString() },
      sendEmail: true,
    });

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "INTERVIEW_SCHEDULED",
      entityType: "InterviewRound",
      entityId: interview._id.toString(),
      metadata: { applicationId: applicationId.toString(), roundNumber },
      ipAddress: req.ip,
    });

    res.status(201).json({ interview });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        `Round number ${roundNumber} already exists for this application.`,
        "DUPLICATE_INTERVIEW_ROUND"
      );
    }
    throw err;
  }
}

export async function listInterviews(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);

  const filter: Record<string, unknown> = { collegeId };

  if (req.user?.role === "STUDENT") {
    const user = await User.findById(req.user.userId).select("email").lean();
    const ownCandidate = await Candidate.findOne({
      collegeId,
      $or: [
        { userId: new Types.ObjectId(req.user.userId) },
        ...(user?.email ? [{ email: user.email }] : []),
      ],
    })
      .select("_id")
      .lean();
    if (!ownCandidate) {
      res.status(200).json({ items: [], total: 0, page, limit });
      return;
    }
    filter.candidateId = ownCandidate._id;
  } else if (
    typeof req.query.candidateId === "string" &&
    Types.ObjectId.isValid(req.query.candidateId)
  ) {
    filter.candidateId = new Types.ObjectId(req.query.candidateId);
  }

  if (
    typeof req.query.applicationId === "string" &&
    Types.ObjectId.isValid(req.query.applicationId)
  ) {
    filter.applicationId = new Types.ObjectId(req.query.applicationId);
  }
  if (
    typeof req.query.jobId === "string" &&
    Types.ObjectId.isValid(req.query.jobId)
  ) {
    filter.jobId = new Types.ObjectId(req.query.jobId);
  }
  if (typeof req.query.result === "string" && req.query.result.trim()) {
    filter.result = req.query.result.trim().toUpperCase();
  }

  const [items, total] = await Promise.all([
    InterviewRound.find(filter)
      .populate("candidateId", "fullName email candidateCode")
      .populate("jobId", "title jobCode")
      .sort({ scheduledAt: 1, roundNumber: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    InterviewRound.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}

export async function submitInterviewFeedback(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "interview ID");
  const input = SubmitInterviewFeedbackSchema.parse(req.body);

  const interview = await InterviewRound.findOne({ _id: id, collegeId });
  if (!interview) {
    throw new AppError(404, "Interview round not found.", "INTERVIEW_NOT_FOUND");
  }

  interview.result = input.result;
  if (input.score !== undefined) interview.score = input.score;
  if (input.feedback !== undefined) interview.feedback = input.feedback;
  interview.evaluatedBy = new Types.ObjectId(req.user!.userId);
  interview.evaluatedAt = new Date();
  await interview.save();

  const application = await Application.findById(interview.applicationId);
  if (application) {
    if (input.result === "PASSED" && input.markSelected) {
      const oldStatus = application.status;
      application.status = "SELECTED";
      application.stageHistory.push({
        fromStatus: oldStatus,
        toStatus: "SELECTED",
        remarks: input.feedback ?? `Passed round ${interview.roundNumber}`,
        changedBy: new Types.ObjectId(req.user!.userId),
        changedAt: new Date(),
      });
      await application.save();
    } else if (input.result === "FAILED") {
      const oldStatus = application.status;
      application.status = "REJECTED";
      application.stageHistory.push({
        fromStatus: oldStatus,
        toStatus: "REJECTED",
        remarks: input.feedback ?? `Failed round ${interview.roundNumber}`,
        changedBy: new Types.ObjectId(req.user!.userId),
        changedAt: new Date(),
      });
      await application.save();
    }
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "INTERVIEW_FEEDBACK_SUBMITTED",
    entityType: "InterviewRound",
    entityId: interview._id.toString(),
    metadata: { result: input.result, score: input.score },
    ipAddress: req.ip,
  });

  res.status(200).json({ interview });
}
