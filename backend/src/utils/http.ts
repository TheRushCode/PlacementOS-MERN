import type { NextFunction, Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

export function resolveTenantObjectId(req: Request): Types.ObjectId {
  const tenantId = req.tenantId ?? req.user?.collegeId ?? null;
  if (!tenantId || !Types.ObjectId.isValid(tenantId)) {
    throw new AppError(
      400,
      "Valid college tenant context is required.",
      "TENANT_REQUIRED"
    );
  }
  return new Types.ObjectId(tenantId);
}

export function assertValidObjectId(id: string, label = "ID"): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new AppError(400, `Invalid ${label}.`, "INVALID_ID");
  }
  return new Types.ObjectId(id);
}

export function parsePagination(query: Request["query"]): {
  page: number;
  limit: number;
  skip: number;
} {
  const rawPage = Number(query.page ?? 1);
  const rawLimit = Number(query.limit ?? 25);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(100, Math.floor(rawLimit))
      : 25;
  return { page, limit, skip: (page - 1) * limit };
}

export function escapeRegex(raw: string, maxLength = 100): string {
  const trimmed = raw.trim().slice(0, maxLength);
  return trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function trustedRegex(pattern: string, options = "i") {
  return mongoose.trusted({ $regex: pattern, $options: options });
}

export function hasUnsafeQueryKeys(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some(hasUnsafeQueryKeys);
  }
  if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (
        k.startsWith("$") ||
        k.includes(".") ||
        k === "__proto__" ||
        k === "constructor"
      ) {
        return true;
      }
      if (hasUnsafeQueryKeys(v)) {
        return true;
      }
    }
  }
  return false;
}

export function isMongoDuplicateError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: number }).code === 11000
  );
}
