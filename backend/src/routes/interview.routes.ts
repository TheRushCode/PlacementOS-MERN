import { Router } from "express";
import {
  createInterview,
  listInterviews,
  submitInterviewFeedback,
} from "../controllers/interview.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const interviewRouter = Router();

interviewRouter.use(requireAuth, requireTenant);

const INTERVIEW_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "RECRUITER",
] as const;

interviewRouter.get("/", asyncHandler(listInterviews));
interviewRouter.post(
  "/",
  requireRoles(...INTERVIEW_ROLES),
  asyncHandler(createInterview)
);
interviewRouter.patch(
  "/:id/feedback",
  requireRoles(...INTERVIEW_ROLES),
  asyncHandler(submitInterviewFeedback)
);
