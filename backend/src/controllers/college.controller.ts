import {
  CreateCollegeSchema,
  UpdateCollegeAcademicsSchema,
  UpdateCollegeSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { College } from "../models/College.js";
import { recordAudit } from "../services/audit.service.js";
import { assertValidObjectId, isMongoDuplicateError } from "../utils/http.js";

function assertCanAccessCollege(req: Request, targetCollegeId: string): void {
  if (!req.user) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }
  if (req.user.role === "SUPER_ADMIN") {
    return;
  }
  if (req.user.collegeId !== targetCollegeId) {
    throw new AppError(
      403,
      "Cross-tenant college access is forbidden.",
      "CROSS_TENANT_FORBIDDEN"
    );
  }
}

export async function listColleges(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  if (req.user.role === "SUPER_ADMIN") {
    const colleges = await College.find().sort({ createdAt: -1 }).limit(500).lean();
    res.status(200).json({ items: colleges, total: colleges.length });
    return;
  }

  if (!req.user.collegeId) {
    res.status(200).json({ items: [], total: 0 });
    return;
  }

  const college = await College.findById(req.user.collegeId).lean();
  res.status(200).json({
    items: college ? [college] : [],
    total: college ? 1 : 0,
  });
}

export async function createCollege(req: Request, res: Response): Promise<void> {
  const input = CreateCollegeSchema.parse(req.body);
  try {
    const college = await College.create(input);
    await recordAudit({
      collegeId: college._id,
      actorId: req.user?.userId ?? null,
      action: "COLLEGE_CREATED",
      entityType: "College",
      entityId: college._id.toString(),
      metadata: { code: college.code },
      ipAddress: req.ip,
    });
    res.status(201).json({ college });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(409, "College code already exists.", "DUPLICATE_COLLEGE");
    }
    throw err;
  }
}

export async function getCollegeById(req: Request, res: Response): Promise<void> {
  const id = assertValidObjectId(String(req.params.id ?? ""), "college ID");
  assertCanAccessCollege(req, id.toString());

  const college = await College.findById(id).lean();
  if (!college) {
    throw new AppError(404, "College not found.", "COLLEGE_NOT_FOUND");
  }
  res.status(200).json({ college });
}

export async function updateCollege(req: Request, res: Response): Promise<void> {
  const id = assertValidObjectId(String(req.params.id ?? ""), "college ID");
  assertCanAccessCollege(req, id.toString());

  const input = UpdateCollegeSchema.parse(req.body);
  const college = await College.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  );

  if (!college) {
    throw new AppError(404, "College not found.", "COLLEGE_NOT_FOUND");
  }

  await recordAudit({
    collegeId: college._id,
    actorId: req.user?.userId ?? null,
    action: "COLLEGE_UPDATED",
    entityType: "College",
    entityId: college._id.toString(),
    metadata: { updatedFields: Object.keys(input) },
    ipAddress: req.ip,
  });

  res.status(200).json({ college });
}

export async function updateCollegeAcademics(
  req: Request,
  res: Response
): Promise<void> {
  const id = assertValidObjectId(String(req.params.id ?? ""), "college ID");
  assertCanAccessCollege(req, id.toString());

  const input = UpdateCollegeAcademicsSchema.parse(req.body);
  const college = await College.findByIdAndUpdate(
    id,
    { $set: input },
    { new: true, runValidators: true }
  );

  if (!college) {
    throw new AppError(404, "College not found.", "COLLEGE_NOT_FOUND");
  }

  await recordAudit({
    collegeId: college._id,
    actorId: req.user?.userId ?? null,
    action: "COLLEGE_ACADEMICS_UPDATED",
    entityType: "College",
    entityId: college._id.toString(),
    ipAddress: req.ip,
  });

  res.status(200).json({ college });
}
