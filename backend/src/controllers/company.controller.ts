import crypto from "node:crypto";
import {
  CompanyStatusSchema,
  CreateCompanySchema,
  HrContactInputSchema,
  HrContactUpdateSchema,
  UpdateCompanySchema,
} from "@placementos/shared";
import type { Request, Response } from "express";
import { AppError } from "../middleware/errorHandler.js";
import { Company } from "../models/Company.js";
import { recordAudit } from "../services/audit.service.js";
import {
  assertValidObjectId,
  escapeRegex,
  isMongoDuplicateError,
  parsePagination,
  resolveTenantObjectId,
  trustedRegex,
} from "../utils/http.js";

function generateCompanyCode(): string {
  return `CMP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function listCompanies(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);

  const filter: Record<string, unknown> = { collegeId };
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { name: trustedRegex(safeSearch) },
      { companyCode: trustedRegex(safeSearch) },
      { industry: trustedRegex(safeSearch) },
      { location: trustedRegex(safeSearch) },
    ];
  }
  if (req.query.isActive === "true" || req.query.isActive === "false") {
    filter.isActive = req.query.isActive === "true";
  }
  if (typeof req.query.tier === "string" && req.query.tier.trim()) {
    filter.tier = req.query.tier.trim().toUpperCase();
  }

  const [items, total] = await Promise.all([
    Company.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Company.countDocuments(filter),
  ]);

  res.status(200).json({ items, total, page, limit });
}

export async function createCompany(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const input = CreateCompanySchema.parse(req.body);

  try {
    const company = await Company.create({
      ...input,
      collegeId,
      companyCode: input.companyCode?.trim().toUpperCase() || generateCompanyCode(),
      hrContacts: input.hrContacts ?? [],
    });

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "COMPANY_CREATED",
      entityType: "Company",
      entityId: company._id.toString(),
      metadata: { companyCode: company.companyCode, name: company.name },
      ipAddress: req.ip,
    });

    res.status(201).json({ company });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "Company with this name or code already exists.",
        "DUPLICATE_COMPANY"
      );
    }
    throw err;
  }
}

export async function getCompanyById(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "company ID");

  const company = await Company.findOne({ _id: id, collegeId }).lean();
  if (!company) {
    throw new AppError(404, "Company not found.", "COMPANY_NOT_FOUND");
  }

  res.status(200).json({ company });
}

export async function updateCompany(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "company ID");
  const input = UpdateCompanySchema.parse(req.body);

  try {
    const company = await Company.findOneAndUpdate(
      { _id: id, collegeId },
      { $set: input },
      { new: true, runValidators: true }
    );

    if (!company) {
      throw new AppError(404, "Company not found.", "COMPANY_NOT_FOUND");
    }

    await recordAudit({
      collegeId,
      actorId: req.user?.userId ?? null,
      action: "COMPANY_UPDATED",
      entityType: "Company",
      entityId: id.toString(),
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: req.ip,
    });

    res.status(200).json({ company });
  } catch (err) {
    if (isMongoDuplicateError(err)) {
      throw new AppError(
        409,
        "Company with this name or code already exists.",
        "DUPLICATE_COMPANY"
      );
    }
    throw err;
  }
}

export async function updateCompanyStatus(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(String(req.params.id ?? ""), "company ID");
  const { isActive } = CompanyStatusSchema.parse(req.body);

  const company = await Company.findOneAndUpdate(
    { _id: id, collegeId },
    {
      $set: {
        isActive,
        deactivatedAt: isActive ? undefined : new Date(),
      },
    },
    { new: true }
  );

  if (!company) {
    throw new AppError(404, "Company not found.", "COMPANY_NOT_FOUND");
  }

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: isActive ? "COMPANY_REACTIVATED" : "COMPANY_DEACTIVATED",
    entityType: "Company",
    entityId: id.toString(),
    ipAddress: req.ip,
  });

  res.status(200).json({ company });
}

export async function addHrContact(req: Request, res: Response): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const companyId = assertValidObjectId(
    String(req.params.id ?? ""),
    "company ID"
  );
  const input = HrContactInputSchema.parse(req.body);

  const company = await Company.findOne({ _id: companyId, collegeId });
  if (!company) {
    throw new AppError(404, "Company not found.", "COMPANY_NOT_FOUND");
  }

  if (input.isPrimary) {
    for (const contact of company.hrContacts) {
      contact.isPrimary = false;
    }
  }

  company.hrContacts.push(input as never);
  await company.save();

  await recordAudit({
    collegeId,
    actorId: req.user?.userId ?? null,
    action: "COMPANY_HR_ADDED",
    entityType: "Company",
    entityId: companyId.toString(),
    metadata: { email: input.email, isPrimary: input.isPrimary },
    ipAddress: req.ip,
  });

  res.status(201).json({ hrContacts: company.hrContacts });
}

export async function updateHrContact(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const companyId = assertValidObjectId(
    String(req.params.id ?? ""),
    "company ID"
  );
  const contactId = assertValidObjectId(
    String(req.params.contactId ?? ""),
    "HR contact ID"
  );
  const input = HrContactUpdateSchema.parse(req.body);

  const company = await Company.findOne({ _id: companyId, collegeId });
  if (!company) {
    throw new AppError(404, "Company not found.", "COMPANY_NOT_FOUND");
  }

  const target = company.hrContacts.find(
    (c) => c._id.toString() === contactId.toString()
  );
  if (!target) {
    throw new AppError(404, "HR contact not found.", "HR_CONTACT_NOT_FOUND");
  }

  if (input.isPrimary) {
    for (const contact of company.hrContacts) {
      contact.isPrimary = false;
    }
  }

  if (input.name !== undefined) target.name = input.name;
  if (input.email !== undefined) target.email = input.email;
  if (input.phone !== undefined) target.phone = input.phone;
  if (input.designation !== undefined) target.designation = input.designation;
  if (input.isPrimary !== undefined) target.isPrimary = input.isPrimary;

  await company.save();

  res.status(200).json({ hrContacts: company.hrContacts });
}

export async function deleteHrContact(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const companyId = assertValidObjectId(
    String(req.params.id ?? ""),
    "company ID"
  );
  const contactId = assertValidObjectId(
    String(req.params.contactId ?? ""),
    "HR contact ID"
  );

  const company = await Company.findOne({ _id: companyId, collegeId });
  if (!company) {
    throw new AppError(404, "Company not found.", "COMPANY_NOT_FOUND");
  }

  const beforeLen = company.hrContacts.length;
  company.hrContacts = company.hrContacts.filter(
    (c) => c._id.toString() !== contactId.toString()
  );

  if (company.hrContacts.length === beforeLen) {
    throw new AppError(404, "HR contact not found.", "HR_CONTACT_NOT_FOUND");
  }

  await company.save();
  res.status(200).json({ hrContacts: company.hrContacts });
}
