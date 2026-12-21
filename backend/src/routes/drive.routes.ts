import { Router } from "express";
import {
  createDrive,
  getDriveById,
  listDrives,
  updateDrive,
  updateDriveStatus,
} from "../controllers/drive.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const driveRouter = Router();

driveRouter.use(requireAuth, requireTenant);

const DRIVE_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "RECRUITER",
] as const;

driveRouter.get("/", asyncHandler(listDrives));
driveRouter.post(
  "/",
  requireRoles(...DRIVE_WRITE_ROLES),
  asyncHandler(createDrive)
);
driveRouter.get("/:id", asyncHandler(getDriveById));
driveRouter.patch(
  "/:id",
  requireRoles(...DRIVE_WRITE_ROLES),
  asyncHandler(updateDrive)
);
driveRouter.patch(
  "/:id/status",
  requireRoles(...DRIVE_WRITE_ROLES),
  asyncHandler(updateDriveStatus)
);
