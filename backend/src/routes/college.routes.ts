import { Router } from "express";
import {
  createCollege,
  getCollegeById,
  listColleges,
  updateCollege,
  updateCollegeAcademics,
} from "../controllers/college.controller.js";
import { requireAuth, requireRoles } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const collegeRouter = Router();

collegeRouter.use(requireAuth);

collegeRouter.get("/", asyncHandler(listColleges));
collegeRouter.post("/", requireRoles("SUPER_ADMIN"), asyncHandler(createCollege));
collegeRouter.get("/:id", asyncHandler(getCollegeById));
collegeRouter.put(
  "/:id",
  requireRoles("SUPER_ADMIN", "COLLEGE_ADMIN", "PLACEMENT_OFFICER"),
  asyncHandler(updateCollege)
);
collegeRouter.put(
  "/:id/academics",
  requireRoles("SUPER_ADMIN", "COLLEGE_ADMIN", "PLACEMENT_OFFICER"),
  asyncHandler(updateCollegeAcademics)
);
