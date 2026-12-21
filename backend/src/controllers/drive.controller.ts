import crypto from "node:crypto";
import {
  CreateDriveSchema,
  UpdateDriveSchema,
  UpdateDriveStatusSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Job } from "../models/Job.js";
import { PlacementDrive } from "../models/PlacementDrive.js";
import { recordAudit } from "../services/audit.service.js";
import {
  assertValidObjectId,
  isMongoDuplicateError,
  parsePagination,
  resolveTenantObjectId,
} from "../utils/http.js";

function generateDriveCode(): string {
  return `DRV-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createDrive(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = CreateDriveSchema.parse(req.body);
  const jobId = assertValidObjectId(input.jobId, "jobId");

  const job = await Job.findOne({ _id: jobId, collegeId }).lean();
  if (!job) {
    throw new AppError(404, "Job not found in this college.", "JOB_NOT_FOUND");
  }

  const companyId = input.companyId
    ? assertValidObjectId(input.companyId, "companyId")
    : job.companyId;

  try {
    const drive = await PlacementDrive.create({
      collegeId,
      driveCode: input.driveCode?.trim().toUpperCase() || generateDriveCode(),
      title: input.title,
      jobId,
      companyId,
      driveType: input.driveType,
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      venueOrLink: input.venueOrLink,
      status: "SCHEDULED",
      createdBy: new Types.ObjectId(req.user!.userId),
    });

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "DRIVE_CREATED",
      entityType: "PlacementDrive",
      entityId: drive._id.toString(),
      metadata: { driveCode: drive.driveCode, jobId: jobId.toString() },
      ipAddress: req.ip,
    });

    res.status(201).json({ drive });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(409, "Drive code already exists.", "DUPLICATE_DRIVE");
    }
    throw err;
  }
}

export async function listDrives(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);

  const filter: Record<string, unknown> = { collegeId };
  if (typeof req.query.status === "string" && req.query.status.trim()) {
    filter.status = req.query.status.trim().toUpperCase();
  }
  if (typeof req.query.driveType === "string" && req.query.driveType.trim()) {
    filter.driveType = req.query.driveType.trim().toUpperCase();
  }
  if (
    typeof req.query.jobId === "string" &&
    Types.ObjectId.isValid(req.query.jobId)
  ) {
    filter.jobId = new Types.ObjectId(req.query.jobId);
  }
  if (
    typeof req.query.companyId === "string" &&
    Types.ObjectId.isValid(req.query.companyId)
  ) {
    filter.companyId = new Types.ObjectId(req.query.companyId);
  }

  const [items, total] = await Promise.all([
    PlacementDrive.find(filter)
      .populate("jobId", "title jobCode status")
      .populate("companyId", "name companyCode")
      .sort({ startDate: 1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PlacementDrive.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}

export async function getDriveById(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "drive ID");

  const drive = await PlacementDrive.findOne({ _id: id, collegeId })
    .populate("jobId", "title jobCode status")
    .populate("companyId", "name companyCode")
    .lean();

  if (!drive) {
    throw new AppError(404, "Placement drive not found.", "DRIVE_NOT_FOUND");
  }

  res.status(200).json({ drive });
}

export async function updateDrive(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "drive ID");
  const input = UpdateDriveSchema.parse(req.body);

  const updateData: Record<string, unknown> = { ...input };
  if (input.startDate) updateData.startDate = new Date(input.startDate);
  if (input.endDate) updateData.endDate = new Date(input.endDate);

  const drive = await PlacementDrive.findOneAndUpdate(
    { _id: id, collegeId },
    { $set: updateData },
    { new: true, runValidators: true }
  );

  if (!drive) {
    throw new AppError(404, "Placement drive not found.", "DRIVE_NOT_FOUND");
  }

  res.status(200).json({ drive });
}

export async function updateDriveStatus(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "drive ID");
  const { status } = UpdateDriveStatusSchema.parse(req.body);

  const drive = await PlacementDrive.findOneAndUpdate(
    { _id: id, collegeId },
    { $set: { status } },
    { new: true }
  );

  if (!drive) {
    throw new AppError(404, "Placement drive not found.", "DRIVE_NOT_FOUND");
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "DRIVE_STATUS_UPDATED",
    entityType: "PlacementDrive",
    entityId: id.toString(),
    metadata: { status },
    ipAddress: req.ip,
  });

  res.status(200).json({ drive });
}
