import { Router } from "express";
import {
  getDashboardSummary,
  listReportCatalog,
  runReport,
} from "../controllers/report.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const reportRouter = Router();

reportRouter.use(requireAuth, requireTenant);

const REPORT_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "DEPARTMENT_STAFF",
  "RECRUITER",
] as const;

reportRouter.get("/dashboard", asyncHandler(getDashboardSummary));
reportRouter.get("/", requireRoles(...REPORT_ROLES), asyncHandler(listReportCatalog));
reportRouter.get(
  "/:reportId",
  requireRoles(...REPORT_ROLES),
  asyncHandler(runReport)
);
