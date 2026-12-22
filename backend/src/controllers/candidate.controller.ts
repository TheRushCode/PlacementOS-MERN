import crypto from "node:crypto";
import {
  BulkImportCandidatesSchema,
  CandidateSkillInputSchema,
  CandidateSkillUpdateSchema,
  CreateCandidateSchema,
  UpdateCandidateSchema,
  VerifyCandidateSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { AuditLog } from "../models/AuditLog.js";
import { Candidate } from "../models/Candidate.js";
import { Skill } from "../models/Skill.js";
import { recordAudit } from "../services/audit.service.js";
import {
  assertValidObjectId,
  escapeRegex,
  isMongoDuplicateError,
  parsePagination,
  resolveTenantObjectId,
  trustedRegex,
} from "../utils/http.js";

function generateCandidateCode(): string {
  return `CAND-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function listCandidates(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);

  const filter: Record<string, unknown> = { collegeId };
  if (req.user?.role === "STUDENT") {
    filter.userId = new Types.ObjectId(req.user.userId);
  }

  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { fullName: trustedRegex(safeSearch) },
      { email: trustedRegex(safeSearch) },
      { candidateCode: trustedRegex(safeSearch) },
      { rollNumber: trustedRegex(safeSearch) },
    ];
  }

  if (typeof req.query.branch === "string" && req.query.branch.trim()) {
    const safeBranch = escapeRegex(req.query.branch);
    filter.branch = trustedRegex(`^${safeBranch}$`);
  }
  if (req.query.graduationYear !== undefined) {
    const year = Number(req.query.graduationYear);
    if (Number.isFinite(year)) {
      filter.passingYear = year;
    }
  }
  if (req.query.minCgpa !== undefined) {
    const minCgpa = Number(req.query.minCgpa);
    if (Number.isFinite(minCgpa)) {
      filter.cgpa = mongoose.trusted({ $gte: minCgpa });
    }
  }
  if (req.query.maxBacklogs !== undefined) {
    const maxBacklogs = Number(req.query.maxBacklogs);
    if (Number.isFinite(maxBacklogs)) {
      filter.backlogCount = mongoose.trusted({ $lte: maxBacklogs });
    }
  }
  if (
    typeof req.query.skill === "string" &&
    Types.ObjectId.isValid(req.query.skill)
  ) {
    filter["skills.skillId"] = new Types.ObjectId(req.query.skill);
  }
  if (
    typeof req.query.verificationStatus === "string" &&
    req.query.verificationStatus.trim()
  ) {
    filter.verificationStatus = req.query.verificationStatus.trim().toUpperCase();
  }
  if (req.query.isActive === "true" || req.query.isActive === "false") {
    filter.isActive = req.query.isActive === "true";
  }

  const sortParam = typeof req.query.sort === "string" ? req.query.sort : "recent";
  const sort: Record<string, 1 | -1> =
    sortParam === "name"
      ? { fullName: 1, _id: 1 }
      : sortParam === "year"
        ? { passingYear: -1, fullName: 1 }
        : { createdAt: -1, _id: -1 };

  const [items, total] = await Promise.all([
    Candidate.find(filter)
      .populate("skills.skillId", "name category")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Candidate.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}

export async function createCandidate(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = CreateCandidateSchema.parse(req.body);

  try {
    const candidate = await Candidate.create({
      ...input,
      collegeId,
      candidateCode: input.candidateCode?.trim() || generateCandidateCode(),
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
      qualificationId: input.qualificationId
        ? assertValidObjectId(input.qualificationId, "qualificationId")
        : null,
    });

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "CANDIDATE_CREATED",
      entityType: "Candidate",
      entityId: candidate._id.toString(),
      metadata: {
        candidateCode: candidate.candidateCode,
        email: candidate.email,
      },
      ipAddress: req.ip,
    });

    res.status(201).json({ candidate });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "Candidate with this email, mobile, or code already exists.",
        "DUPLICATE_CANDIDATE"
      );
    }
    throw err;
  }
}

export async function bulkImportCandidates(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { candidates } = BulkImportCandidatesSchema.parse(req.body);

  const createdIds: string[] = [];
  const errors: Array<{ row: number; email?: string; reason: string }> = [];

  for (let i = 0; i < candidates.length; i += 1) {
    const rawRow = candidates[i] ?? {};
    const parsed = CreateCandidateSchema.safeParse(rawRow);
    const emailHint =
      typeof rawRow.email === "string" ? rawRow.email : undefined;

    if (!parsed.success) {
      errors.push({
        row: i + 1,
        email: emailHint,
        reason: parsed.error.issues.map((issue) => issue.message).join("; "),
      });
      continue;
    }

    try {
      const data = parsed.data;
      const created = await Candidate.create({
        ...data,
        collegeId,
        candidateCode: data.candidateCode?.trim() || generateCandidateCode(),
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        qualificationId: data.qualificationId
          ? assertValidObjectId(data.qualificationId, "qualificationId")
          : null,
      });
      createdIds.push(created._id.toString());
    } catch (err) {
      errors.push({
        row: i + 1,
        email: parsed.data.email,
        reason: isMongoDuplicateError(err)
          ? "Duplicate email, mobile, or candidateCode"
          : err instanceof Error
            ? err.message
            : "Insert failed",
      });
    }
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "CANDIDATE_BULK_IMPORTED",
    entityType: "Candidate",
    metadata: {
      createdCount: createdIds.length,
      skippedCount: errors.length,
    },
    ipAddress: req.ip,
  });

  res.status(200).json({
    createdCount: createdIds.length,
    skippedCount: errors.length,
    createdIds,
    errors,
  });
}

export async function getCandidateById(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "candidate ID");

  const candidate = await Candidate.findOne({ _id: id, collegeId })
    .populate("skills.skillId", "name category")
    .lean();

  if (!candidate) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }

  if (
    req.user?.role === "STUDENT" &&
    candidate.userId?.toString() !== req.user.userId
  ) {
    throw new AppError(403, "Access denied.", "FORBIDDEN");
  }

  res.status(200).json({ candidate });
}

export async function updateCandidate(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "candidate ID");
  const input = UpdateCandidateSchema.parse(req.body);

  const existing = await Candidate.findOne({ _id: id, collegeId });
  if (!existing) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }

  if (
    req.user?.role === "STUDENT" &&
    existing.userId?.toString() !== req.user.userId
  ) {
    throw new AppError(403, "Access denied.", "FORBIDDEN");
  }

  const updatePayload: Record<string, unknown> = { ...input };
  if (input.dateOfBirth) {
    updatePayload.dateOfBirth = new Date(input.dateOfBirth);
  }
  if (input.qualificationId) {
    updatePayload.qualificationId = assertValidObjectId(
      input.qualificationId,
      "qualificationId"
    );
  }

  try {
    const updated = await Candidate.findOneAndUpdate(
      { _id: id, collegeId },
      { $set: updatePayload },
      { new: true, runValidators: true }
    ).populate("skills.skillId", "name category");

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "CANDIDATE_UPDATED",
      entityType: "Candidate",
      entityId: id.toString(),
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: req.ip,
    });

    res.status(200).json({ candidate: updated });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "Candidate email, mobile, or code already exists.",
        "DUPLICATE_CANDIDATE"
      );
    }
    throw err;
  }
}

export async function updateCandidateStatus(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "candidate ID");
  const isActive = Boolean((req.body as { isActive?: unknown })?.isActive);

  const candidate = await Candidate.findOneAndUpdate(
    { _id: id, collegeId },
    {
      $set: {
        isActive,
        deactivatedAt: isActive ? undefined : new Date(),
      },
    },
    { new: true }
  );

  if (!candidate) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: isActive ? "CANDIDATE_REACTIVATED" : "CANDIDATE_DEACTIVATED",
    entityType: "Candidate",
    entityId: id.toString(),
    ipAddress: req.ip,
  });

  res.status(200).json({ candidate });
}

export async function verifyCandidate(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "candidate ID");
  const input = VerifyCandidateSchema.parse(req.body);

  const candidate = await Candidate.findOneAndUpdate(
    { _id: id, collegeId },
    {
      $set: {
        verificationStatus: input.verificationStatus,
        verificationRemarks: input.remarks,
      },
    },
    { new: true }
  );

  if (!candidate) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "CANDIDATE_VERIFIED",
    entityType: "Candidate",
    entityId: id.toString(),
    metadata: {
      verificationStatus: input.verificationStatus,
      remarks: input.remarks,
    },
    ipAddress: req.ip,
  });

  res.status(200).json({ candidate });
}

function assertCanMutateCandidateSkills(
  req: Request,
  candidateUserId?: Types.ObjectId | null
): void {
  if (!req.user) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }
  const staffAllowed = [
    "SUPER_ADMIN",
    "COLLEGE_ADMIN",
    "PLACEMENT_OFFICER",
    "DEPARTMENT_STAFF",
  ];
  if (staffAllowed.includes(req.user.role)) {
    return;
  }
  if (
    req.user.role === "STUDENT" &&
    candidateUserId?.toString() === req.user.userId
  ) {
    return;
  }
  throw new AppError(
    403,
    "You do not have permission to modify this candidate's skills.",
    "FORBIDDEN"
  );
}

export async function addCandidateSkill(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const candidateId = assertValidObjectId(
    String(req.params.id ?? ""),
    "candidate ID"
  );
  const input = CandidateSkillInputSchema.parse(req.body);
  const skillId = assertValidObjectId(input.skillId, "skill ID");

  const [candidate, skill] = await Promise.all([
    Candidate.findOne({ _id: candidateId, collegeId }),
    Skill.findOne({
      _id: skillId,
      $or: [{ collegeId }, { collegeId: null }],
    }).lean(),
  ]);

  if (!candidate) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }
  assertCanMutateCandidateSkills(req, candidate.userId);
  if (!skill) {
    throw new AppError(404, "Skill not found.", "SKILL_NOT_FOUND");
  }

  const duplicate = candidate.skills.some(
    (entry) => entry.skillId.toString() === skillId.toString()
  );
  if (duplicate) {
    throw new AppError(
      409,
      "Skill is already assigned to this candidate.",
      "DUPLICATE_CANDIDATE_SKILL"
    );
  }

  candidate.skills.push({
    skillId,
    proficiencyLevel: input.proficiencyLevel,
    yearsExperience: input.yearsExperience,
    isPrimary: input.isPrimary,
    verified: false,
  });
  await candidate.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "CANDIDATE_SKILL_ADDED",
    entityType: "Candidate",
    entityId: candidateId.toString(),
    metadata: {
      skillId: skillId.toString(),
      skillName: skill.name,
      proficiencyLevel: input.proficiencyLevel,
    },
    ipAddress: req.ip,
  });

  res.status(201).json({ skills: candidate.skills });
}

export async function updateCandidateSkill(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const candidateId = assertValidObjectId(
    String(req.params.id ?? ""),
    "candidate ID"
  );
  const skillId = assertValidObjectId(
    String(req.params.skillId ?? ""),
    "skill ID"
  );
  const input = CandidateSkillUpdateSchema.parse(req.body);

  const candidate = await Candidate.findOne({ _id: candidateId, collegeId });
  if (!candidate) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }
  assertCanMutateCandidateSkills(req, candidate.userId);

  const entry = candidate.skills.find(
    (item) => item.skillId.toString() === skillId.toString()
  );
  if (!entry) {
    throw new AppError(
      404,
      "Candidate skill assignment not found.",
      "CANDIDATE_SKILL_NOT_FOUND"
    );
  }

  if (input.proficiencyLevel !== undefined) {
    entry.proficiencyLevel = input.proficiencyLevel;
  }
  if (input.yearsExperience !== undefined) {
    entry.yearsExperience = input.yearsExperience;
  }
  if (input.isPrimary !== undefined) {
    entry.isPrimary = input.isPrimary;
  }
  await candidate.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "CANDIDATE_SKILL_UPDATED",
    entityType: "Candidate",
    entityId: candidateId.toString(),
    metadata: { skillId: skillId.toString(), ...input },
    ipAddress: req.ip,
  });

  res.status(200).json({ skills: candidate.skills });
}

export async function removeCandidateSkill(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const candidateId = assertValidObjectId(
    String(req.params.id ?? ""),
    "candidate ID"
  );
  const skillId = assertValidObjectId(
    String(req.params.skillId ?? ""),
    "skill ID"
  );

  const candidate = await Candidate.findOne({ _id: candidateId, collegeId });
  if (!candidate) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }
  assertCanMutateCandidateSkills(req, candidate.userId);

  const beforeLen = candidate.skills.length;
  candidate.skills = candidate.skills.filter(
    (item) => item.skillId.toString() !== skillId.toString()
  );

  if (candidate.skills.length === beforeLen) {
    throw new AppError(
      404,
      "Candidate skill assignment not found.",
      "CANDIDATE_SKILL_NOT_FOUND"
    );
  }

  await candidate.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "CANDIDATE_SKILL_REMOVED",
    entityType: "Candidate",
    entityId: candidateId.toString(),
    metadata: { skillId: skillId.toString() },
    ipAddress: req.ip,
  });

  res.status(200).json({ skills: candidate.skills });
}

export async function getCandidateAuditHistory(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const candidateId = assertValidObjectId(
    String(req.params.id ?? ""),
    "candidate ID"
  );
  const { page, limit, skip } = parsePagination(req.query);

  const exists = await Candidate.exists({ _id: candidateId, collegeId });
  if (!exists) {
    throw new AppError(404, "Candidate not found.", "CANDIDATE_NOT_FOUND");
  }

  const filter = {
    collegeId,
    entityType: "Candidate",
    entityId: candidateId.toString(),
  };

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate("actorId", "name email role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}
