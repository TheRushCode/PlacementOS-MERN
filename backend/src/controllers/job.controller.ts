import crypto from "node:crypto";
import {
  CreateJobSchema,
  UpdateJobSchema,
  UpdateJobSkillsSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Candidate } from "../models/Candidate.js";
import { College } from "../models/College.js";
import { Company } from "../models/Company.js";
import { Job } from "../models/Job.js";
import { User } from "../models/User.js";
import { recordAudit } from "../services/audit.service.js";
import {
  evaluateCandidateEligibility,
  getEligibleCandidatesForJob,
  getEligibleJobsForCandidate,
} from "../services/eligibility.service.js";
import {
  assertValidObjectId,
  escapeRegex,
  isMongoDuplicateError,
  parsePagination,
  resolveTenantObjectId,
  trustedRegex,
} from "../utils/http.js";

function generateJobCode(): string {
  return `JOB-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createJob(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = CreateJobSchema.parse(req.body);
  const companyId = assertValidObjectId(input.companyId, "companyId");

  const company = await Company.findOne({ _id: companyId, collegeId }).lean();
  if (!company) {
    throw new AppError(404, "Company not found in this college.", "COMPANY_NOT_FOUND");
  }
  if (!company.isActive) {
    throw new AppError(
      400,
      "Cannot create a job for a deactivated company.",
      "COMPANY_INACTIVE"
    );
  }

  try {
    const criteria = input.eligibilityCriteria;
    const job = await Job.create({
      collegeId,
      jobCode: input.jobCode?.trim().toUpperCase() || generateJobCode(),
      companyId,
      createdBy: new Types.ObjectId(req.user!.userId),
      title: input.title,
      description: input.description,
      jobType: input.jobType,
      workMode: input.workMode,
      location: input.location,
      ctcMin: input.ctcMin ?? null,
      ctcMax: input.ctcMax ?? null,
      stipend: input.stipend ?? null,
      openings: input.openings,
      postedDate: new Date(),
      applicationDeadline: new Date(input.applicationDeadline),
      status: "DRAFT",
      eligibilityCriteria: criteria
        ? {
            ...criteria,
            allowedQualificationIds: criteria.allowedQualificationIds.map((id) =>
              assertValidObjectId(id, "qualificationId")
            ),
          }
        : undefined,
      requiredSkills: input.requiredSkills.map((s) => ({
        skillId: assertValidObjectId(s.skillId, "skillId"),
        mandatory: s.mandatory,
        minProficiency: s.minProficiency,
      })),
    });

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "JOB_CREATED",
      entityType: "Job",
      entityId: job._id.toString(),
      metadata: { jobCode: job.jobCode, title: job.title },
      ipAddress: req.ip,
    });

    res.status(201).json({ job });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(409, "Job code already exists.", "DUPLICATE_JOB");
    }
    throw err;
  }
}

export async function listJobs(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);

  const filter: Record<string, unknown> = { collegeId };

  if (req.user?.role === "STUDENT") {
    filter.status = "PUBLISHED";
  } else if (typeof req.query.status === "string" && req.query.status.trim()) {
    filter.status = req.query.status.trim().toUpperCase();
  }

  if (
    typeof req.query.companyId === "string" &&
    Types.ObjectId.isValid(req.query.companyId)
  ) {
    filter.companyId = new Types.ObjectId(req.query.companyId);
  }
  if (typeof req.query.jobType === "string" && req.query.jobType.trim()) {
    filter.jobType = req.query.jobType.trim().toUpperCase();
  }
  if (typeof req.query.branch === "string" && req.query.branch.trim()) {
    const safeBranch = escapeRegex(req.query.branch);
    filter.$or = [
      { "eligibilityCriteria.allowedBranches": mongoose.trusted({ $size: 0 }) },
      {
        "eligibilityCriteria.allowedBranches": trustedRegex(`^${safeBranch}$`),
      },
    ];
  }
  if (req.query.minCtc !== undefined) {
    const minCtc = Number(req.query.minCtc);
    if (Number.isFinite(minCtc)) {
      filter.ctcMax = mongoose.trusted({ $gte: minCtc });
    }
  }
  const keyword =
    typeof req.query.keyword === "string"
      ? req.query.keyword.trim()
      : typeof req.query.search === "string"
        ? req.query.search.trim()
        : "";
  if (keyword) {
    filter.title = trustedRegex(escapeRegex(keyword));
  }

  const [items, total] = await Promise.all([
    Job.find(filter)
      .populate("companyId", "name companyCode industry location tier isActive")
      .populate("requiredSkills.skillId", "name category")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Job.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}

export async function getJobById(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "job ID");

  const job = await Job.findOne({ _id: id, collegeId })
    .populate("companyId", "name companyCode industry location tier isActive")
    .populate("requiredSkills.skillId", "name category")
    .lean();

  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }

  if (req.user?.role === "STUDENT" && job.status !== "PUBLISHED") {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }

  res.status(200).json({ job });
}

export async function updateJob(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "job ID");
  const input = UpdateJobSchema.parse(req.body);

  const job = await Job.findOne({ _id: id, collegeId });
  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }
  if (job.status === "CLOSED" || job.status === "ARCHIVED") {
    throw new AppError(
      409,
      `Cannot edit a job in ${job.status} status.`,
      "JOB_LOCKED"
    );
  }

  if (input.title !== undefined) job.title = input.title;
  if (input.description !== undefined) job.description = input.description;
  if (input.jobType !== undefined) job.jobType = input.jobType;
  if (input.workMode !== undefined) job.workMode = input.workMode;
  if (input.location !== undefined) job.location = input.location;
  if (input.ctcMin !== undefined) job.ctcMin = input.ctcMin;
  if (input.ctcMax !== undefined) job.ctcMax = input.ctcMax;
  if (input.stipend !== undefined) job.stipend = input.stipend;
  if (input.openings !== undefined) job.openings = input.openings;
  if (input.applicationDeadline !== undefined) {
    job.applicationDeadline = new Date(input.applicationDeadline);
  }
  if (input.eligibilityCriteria !== undefined) {
    job.eligibilityCriteria = {
      ...input.eligibilityCriteria,
      allowedQualificationIds:
        input.eligibilityCriteria.allowedQualificationIds.map((qid) =>
          assertValidObjectId(qid, "qualificationId")
        ),
    };
  }
  if (input.requiredSkills !== undefined) {
    job.requiredSkills = input.requiredSkills.map((s) => ({
      skillId: assertValidObjectId(s.skillId, "skillId"),
      mandatory: s.mandatory,
      minProficiency: s.minProficiency,
    }));
  }

  await job.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "JOB_UPDATED",
    entityType: "Job",
    entityId: job._id.toString(),
    metadata: { updatedFields: Object.keys(input) },
    ipAddress: req.ip,
  });

  res.status(200).json({ job });
}

export async function updateJobSkills(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "job ID");
  const { requiredSkills } = UpdateJobSkillsSchema.parse(req.body);

  const job = await Job.findOne({ _id: id, collegeId });
  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }
  if (job.status === "CLOSED" || job.status === "ARCHIVED") {
    throw new AppError(
      409,
      `Cannot update skills for a job in ${job.status} status.`,
      "JOB_LOCKED"
    );
  }

  job.requiredSkills = requiredSkills.map((s) => ({
    skillId: assertValidObjectId(s.skillId, "skillId"),
    mandatory: s.mandatory,
    minProficiency: s.minProficiency,
  }));
  await job.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "JOB_SKILLS_UPDATED",
    entityType: "Job",
    entityId: job._id.toString(),
    metadata: { skillCount: job.requiredSkills.length },
    ipAddress: req.ip,
  });

  res.status(200).json({ job });
}

export async function publishJob(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "job ID");

  const job = await Job.findOne({ _id: id, collegeId });
  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }
  if (job.status !== "DRAFT") {
    throw new AppError(
      409,
      `Only DRAFT jobs can be published (current status: ${job.status}).`,
      "INVALID_JOB_TRANSITION"
    );
  }

  const company = await Company.findOne({
    _id: job.companyId,
    collegeId,
  }).lean();
  if (!company || !company.isActive) {
    throw new AppError(
      400,
      "Cannot publish job: associated company is inactive.",
      "COMPANY_INACTIVE"
    );
  }

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  if (job.applicationDeadline.getTime() < todayStart.getTime()) {
    throw new AppError(
      400,
      "Cannot publish job: application deadline is in the past.",
      "DEADLINE_ELAPSED"
    );
  }

  job.status = "PUBLISHED";
  job.publishedAt = new Date();
  await job.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "JOB_PUBLISHED",
    entityType: "Job",
    entityId: job._id.toString(),
    ipAddress: req.ip,
  });

  res.status(200).json({ job });
}

export async function closeJob(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "job ID");

  const job = await Job.findOne({ _id: id, collegeId });
  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }
  if (job.status !== "PUBLISHED") {
    throw new AppError(
      409,
      `Only PUBLISHED jobs can be closed (current status: ${job.status}).`,
      "INVALID_JOB_TRANSITION"
    );
  }

  job.status = "CLOSED";
  job.closedAt = new Date();
  await job.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "JOB_CLOSED",
    entityType: "Job",
    entityId: job._id.toString(),
    ipAddress: req.ip,
  });

  res.status(200).json({ job });
}

export async function archiveJob(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "job ID");

  const job = await Job.findOne({ _id: id, collegeId });
  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }
  if (job.status === "ARCHIVED") {
    throw new AppError(409, "Job is already archived.", "INVALID_JOB_TRANSITION");
  }

  job.status = "ARCHIVED";
  job.archivedAt = new Date();
  await job.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "JOB_ARCHIVED",
    entityType: "Job",
    entityId: job._id.toString(),
    ipAddress: req.ip,
  });

  res.status(200).json({ job });
}

export async function checkJobEligibilityForCandidate(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const jobId = assertValidObjectId(String(req.params.id ?? ""), "job ID");
  const candidateId = assertValidObjectId(
    String(req.params.candidateId ?? ""),
    "candidate ID"
  );

  const [job, candidate, college] = await Promise.all([
    Job.findOne({ _id: jobId, collegeId }).lean(),
    Candidate.findOne({ _id: candidateId, collegeId }).lean(),
    College.findById(collegeId).select("placementPolicy").lean(),
  ]);

  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }
  if (!candidate) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }

  if (req.user?.role === "STUDENT") {
    const user = await User.findById(req.user.userId).select("email").lean();
    const ownsCandidate =
      candidate.userId?.toString() === req.user.userId ||
      (Boolean(user?.email) && candidate.email === user?.email);
    if (!ownsCandidate) {
      throw new AppError(403, "Access denied.", "FORBIDDEN");
    }
  }

  const result = evaluateCandidateEligibility(candidate, job, {
    checkPublished: true,
    checkDeadline: true,
    requireProfileVerificationPolicy:
      college?.placementPolicy?.requireProfileVerification ?? false,
    maxOffersPerStudent: college?.placementPolicy?.maxOffersPerStudent,
  });

  res.status(200).json(result);
}

export async function listEligibleCandidatesForJob(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const jobId = assertValidObjectId(String(req.params.id ?? ""), "job ID");

  const job = await Job.findOne({ _id: jobId, collegeId });
  if (!job) {
    throw new AppError(404, "Job not found.", "JOB_NOT_FOUND");
  }

  const matches = await getEligibleCandidatesForJob(collegeId, job);
  res.status(200).json({
    eligibleCount: matches.length,
    items: matches.map(({ candidate, result }) => ({
      candidate: {
        _id: candidate._id,
        candidateCode: candidate.candidateCode,
        fullName: candidate.fullName,
        email: candidate.email,
        branch: candidate.branch,
        passingYear: candidate.passingYear,
        cgpa: candidate.cgpa,
      },
      eligibility: result,
    })),
  });
}

export async function listEligibleJobsForMe(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const userId = req.user?.userId;
  if (!userId) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const user = await User.findById(userId).select("email").lean();
  const candidate = await Candidate.findOne({
    collegeId,
    $or: [
      { userId: new Types.ObjectId(userId) },
      ...(user?.email ? [{ email: user.email }] : []),
    ],
  });

  if (!candidate) {
    throw new AppError(
      404,
      "Student candidate profile not found.",
      "CANDIDATE_NOT_FOUND"
    );
  }

  const jobs = await getEligibleJobsForCandidate(collegeId, candidate);
  res.status(200).json({
    candidateId: candidate._id,
    items: jobs.map(({ job, result }) => ({
      job,
      eligibility: result,
    })),
  });
}
