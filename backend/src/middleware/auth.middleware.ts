import type { UserRole } from "@placementos/shared";
import type { NextFunction, Request, Response } from "express";
import { AppError } from "./errorHandler.js";
import { User } from "../models/User.js";
import { verifyAccessToken } from "../services/jwt.service.js";

export interface AuthenticatedUser {
  userId: string;
  role: UserRole;
  collegeId: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      tenantId?: string | null;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);

    const user = await User.findById(payload.userId)
      .select("_id role collegeId isActive")
      .lean();

    if (!user || !user.isActive) {
      throw new AppError(401, "Invalid or inactive user session.", "UNAUTHORIZED");
    }

    req.user = {
      userId: user._id.toString(),
      role: user.role,
      collegeId: user.collegeId ? user.collegeId.toString() : null,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, "Invalid or expired access token.", "UNAUTHORIZED"));
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "Authentication required.", "UNAUTHORIZED"));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          "You do not have permission to perform this action.",
          "FORBIDDEN"
        )
      );
      return;
    }
    next();
  };
}

function extractRequestedCollegeId(req: Request): string | undefined {
  const fromHeader = req.headers["x-college-id"];
  if (typeof fromHeader === "string" && fromHeader.trim()) {
    return fromHeader.trim();
  }
  const fromQuery = req.query.collegeId;
  if (typeof fromQuery === "string" && fromQuery.trim()) {
    return fromQuery.trim();
  }
  const fromBody =
    req.body && typeof req.body === "object" && "collegeId" in req.body
      ? (req.body as { collegeId?: unknown }).collegeId
      : undefined;
  if (typeof fromBody === "string" && fromBody.trim()) {
    return fromBody.trim();
  }
  const fromParams = req.params.collegeId;
  if (typeof fromParams === "string" && fromParams.trim()) {
    return fromParams.trim();
  }
  return undefined;
}

export function requireTenant(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new AppError(401, "Authentication required.", "UNAUTHORIZED"));
    return;
  }

  const requestedCollegeId = extractRequestedCollegeId(req);

  if (req.user.role === "SUPER_ADMIN") {
    req.tenantId = requestedCollegeId ?? null;
    next();
    return;
  }

  if (!req.user.collegeId) {
    next(
      new AppError(
        403,
        "Tenant context is missing for this account.",
        "TENANT_REQUIRED"
      )
    );
    return;
  }

  if (requestedCollegeId && requestedCollegeId !== req.user.collegeId) {
    next(
      new AppError(
        403,
        "Cross-tenant access is forbidden.",
        "CROSS_TENANT_FORBIDDEN"
      )
    );
    return;
  }

  req.tenantId = req.user.collegeId;
  next();
}
