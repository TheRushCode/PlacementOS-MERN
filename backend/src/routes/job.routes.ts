import { Router } from "express";
import {
  archiveJob,
  checkJobEligibilityForCandidate,
  closeJob,
  createJob,
  getJobById,
  listEligibleCandidatesForJob,
  listEligibleJobsForMe,
  listJobs,
  publishJob,
  updateJob,
  updateJobSkills,
} from "../controllers/job.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const jobRouter = Router();

jobRouter.use(requireAuth, requireTenant);

const JOB_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "RECRUITER",
] as const;

const STAFF_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "DEPARTMENT_STAFF",
  "RECRUITER",
] as const;

// Static route must precede /:id
jobRouter.get(
  "/eligible-for-me",
  requireRoles("STUDENT"),
  asyncHandler(listEligibleJobsForMe)
);

jobRouter.get("/", asyncHandler(listJobs));
jobRouter.post(
  "/",
  requireRoles(...JOB_WRITE_ROLES),
  asyncHandler(createJob)
);
jobRouter.get("/:id", asyncHandler(getJobById));
jobRouter.patch(
  "/:id",
  requireRoles(...JOB_WRITE_ROLES),
  asyncHandler(updateJob)
);
jobRouter.patch(
  "/:id/skills",
  requireRoles(...JOB_WRITE_ROLES),
  asyncHandler(updateJobSkills)
);
jobRouter.post(
  "/:id/publish",
  requireRoles(...JOB_WRITE_ROLES),
  asyncHandler(publishJob)
);
jobRouter.post(
  "/:id/close",
  requireRoles(...JOB_WRITE_ROLES),
  asyncHandler(closeJob)
);
jobRouter.post(
  "/:id/archive",
  requireRoles(...JOB_WRITE_ROLES),
  asyncHandler(archiveJob)
);
jobRouter.get(
  "/:id/eligibility/:candidateId",
  asyncHandler(checkJobEligibilityForCandidate)
);
jobRouter.get(
  "/:id/eligible-candidates",
  requireRoles(...STAFF_ROLES),
  asyncHandler(listEligibleCandidatesForJob)
);
