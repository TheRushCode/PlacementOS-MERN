import { Router } from "express";
import {
  createQualification,
  listQualifications,
  updateQualification,
} from "../controllers/catalog.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const qualificationRouter = Router();

qualificationRouter.use(requireAuth, requireTenant);

qualificationRouter.get("/", asyncHandler(listQualifications));
qualificationRouter.post(
  "/",
  requireRoles(
    "SUPER_ADMIN",
    "COLLEGE_ADMIN",
    "PLACEMENT_OFFICER",
    "DEPARTMENT_STAFF",
    "RECRUITER"
  ),
  asyncHandler(createQualification)
);
qualificationRouter.put(
  "/:id",
  requireRoles(
    "SUPER_ADMIN",
    "COLLEGE_ADMIN",
    "PLACEMENT_OFFICER",
    "DEPARTMENT_STAFF",
    "RECRUITER"
  ),
  asyncHandler(updateQualification)
);
