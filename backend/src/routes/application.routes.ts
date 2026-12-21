import { Router } from "express";
import {
  applyToJob,
  bulkUpdateApplicationStatus,
  listApplications,
  updateApplicationStatus,
  withdrawApplication,
} from "../controllers/application.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const applicationRouter = Router();

applicationRouter.use(requireAuth, requireTenant);

const STAFF_DECISION_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "RECRUITER",
] as const;

applicationRouter.get("/", asyncHandler(listApplications));
applicationRouter.post("/", asyncHandler(applyToJob));
applicationRouter.post("/:id/withdraw", asyncHandler(withdrawApplication));
applicationRouter.patch(
  "/:id/status",
  requireRoles(...STAFF_DECISION_ROLES),
  asyncHandler(updateApplicationStatus)
);
applicationRouter.post(
  "/bulk-status",
  requireRoles(...STAFF_DECISION_ROLES),
  asyncHandler(bulkUpdateApplicationStatus)
);
