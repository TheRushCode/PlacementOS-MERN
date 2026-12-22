import express, { Router } from "express";
import {
  addCandidateSkill,
  bulkImportCandidates,
  createCandidate,
  getCandidateAuditHistory,
  getCandidateById,
  listCandidates,
  removeCandidateSkill,
  updateCandidate,
  updateCandidateSkill,
  updateCandidateStatus,
  verifyCandidate,
} from "../controllers/candidate.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const candidateRouter = Router();

candidateRouter.use(requireAuth, requireTenant);

const STAFF_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "DEPARTMENT_STAFF",
  "RECRUITER",
] as const;

candidateRouter.get("/", asyncHandler(listCandidates));
candidateRouter.post(
  "/",
  requireRoles(...STAFF_ROLES),
  asyncHandler(createCandidate)
);
candidateRouter.post(
  "/bulk-import",
  express.json({ limit: "2mb" }),
  requireRoles("SUPER_ADMIN", "COLLEGE_ADMIN", "PLACEMENT_OFFICER", "DEPARTMENT_STAFF"),
  asyncHandler(bulkImportCandidates)
);
candidateRouter.get("/:id", asyncHandler(getCandidateById));
candidateRouter.put("/:id", asyncHandler(updateCandidate));
candidateRouter.put(
  "/:id/status",
  requireRoles("SUPER_ADMIN", "COLLEGE_ADMIN", "PLACEMENT_OFFICER"),
  asyncHandler(updateCandidateStatus)
);
candidateRouter.put(
  "/:id/verify",
  requireRoles("SUPER_ADMIN", "COLLEGE_ADMIN", "PLACEMENT_OFFICER", "DEPARTMENT_STAFF"),
  asyncHandler(verifyCandidate)
);
candidateRouter.post("/:id/skills", asyncHandler(addCandidateSkill));
candidateRouter.put("/:id/skills/:skillId", asyncHandler(updateCandidateSkill));
candidateRouter.delete("/:id/skills/:skillId", asyncHandler(removeCandidateSkill));
candidateRouter.get(
  "/:id/audit-history",
  requireRoles(...STAFF_ROLES),
  asyncHandler(getCandidateAuditHistory)
);
