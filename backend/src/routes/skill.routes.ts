import { Router } from "express";
import {
  createSkill,
  listSkills,
  updateSkill,
} from "../controllers/catalog.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const skillRouter = Router();

skillRouter.use(requireAuth, requireTenant);

skillRouter.get("/", asyncHandler(listSkills));
skillRouter.post(
  "/",
  requireRoles(
    "SUPER_ADMIN",
    "COLLEGE_ADMIN",
    "PLACEMENT_OFFICER",
    "DEPARTMENT_STAFF",
    "RECRUITER"
  ),
  asyncHandler(createSkill)
);
skillRouter.put(
  "/:id",
  requireRoles(
    "SUPER_ADMIN",
    "COLLEGE_ADMIN",
    "PLACEMENT_OFFICER",
    "DEPARTMENT_STAFF",
    "RECRUITER"
  ),
  asyncHandler(updateSkill)
);
