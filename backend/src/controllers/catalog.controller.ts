import {
  QualificationCreateSchema,
  QualificationUpdateSchema,
  SkillCreateSchema,
  SkillUpdateSchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { Qualification } from "../models/Qualification.js";
import { Skill } from "../models/Skill.js";
import {
  assertValidObjectId,
  escapeRegex,
  isMongoDuplicateError,
  resolveTenantObjectId,
  trustedRegex,
} from "../utils/http.js";

export async function listQualifications(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const activeOnly = req.query.active === "true";

  const filter: Record<string, unknown> = { collegeId };
  if (activeOnly) {
    filter.isActive = true;
  }
  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { name: trustedRegex(safeSearch) },
      { code: trustedRegex(safeSearch) },
    ];
  }

  const items = await Qualification.find(filter)
    .sort({ name: 1 })
    .limit(500)
    .lean();
  res.status(200).json({ items, total: items.length });
}

export async function createQualification(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = QualificationCreateSchema.parse(req.body);

  try {
    const qualification = await Qualification.create({
      ...input,
      collegeId,
    });
    res.status(201).json({ qualification });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "Qualification with this name or code already exists.",
        "DUPLICATE_QUALIFICATION"
      );
    }
    throw err;
  }
}

export async function updateQualification(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "qualification ID");
  const input = QualificationUpdateSchema.parse(req.body);

  try {
    const qualification = await Qualification.findOneAndUpdate(
      { _id: id, collegeId },
      { $set: input },
      { new: true, runValidators: true }
    );
    if (!qualification) {
      throw new AppError(
        404,
        "Qualification not found.",
        "QUALIFICATION_NOT_FOUND"
      );
    }
    res.status(200).json({ qualification });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "Qualification with this name or code already exists.",
        "DUPLICATE_QUALIFICATION"
      );
    }
    throw err;
  }
}

export async function listSkills(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const category =
    typeof req.query.category === "string" ? req.query.category.trim() : "";
  const activeOnly = req.query.active === "true";

  const filter: Record<string, unknown> = {
    $or: [{ collegeId }, { collegeId: null }],
  };
  if (activeOnly) {
    filter.isActive = true;
  }
  if (category) {
    filter.category = trustedRegex(escapeRegex(category));
  }
  if (search) {
    filter.name = trustedRegex(escapeRegex(search));
  }

  const items = await Skill.find(filter).sort({ name: 1 }).limit(500).lean();
  res.status(200).json({ items, total: items.length });
}

export async function createSkill(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = SkillCreateSchema.parse(req.body);

  try {
    const skill = await Skill.create({
      ...input,
      collegeId,
      normalizedName: input.name.trim().toLowerCase(),
    });
    res.status(201).json({ skill });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(409, "Skill already exists.", "DUPLICATE_SKILL");
    }
    throw err;
  }
}

export async function updateSkill(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "skill ID");
  const input = SkillUpdateSchema.parse(req.body);

  const updateData: Record<string, unknown> = { ...input };
  if (input.name) {
    updateData.normalizedName = input.name.trim().toLowerCase();
  }

  try {
    const skill = await Skill.findOneAndUpdate(
      { _id: id, collegeId },
      { $set: updateData },
      { new: true, runValidators: true }
    );
    if (!skill) {
      throw new AppError(404, "Skill not found.", "SKILL_NOT_FOUND");
    }
    res.status(200).json({ skill });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(409, "Skill already exists.", "DUPLICATE_SKILL");
    }
    throw err;
  }
}
