import { Router } from "express";
import {
  addHrContact,
  createCompany,
  deleteHrContact,
  getCompanyById,
  listCompanies,
  updateCompany,
  updateCompanyStatus,
  updateHrContact,
} from "../controllers/company.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const companyRouter = Router();

companyRouter.use(requireAuth, requireTenant);

const COMPANY_WRITE_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
  "RECRUITER",
] as const;

companyRouter.get("/", asyncHandler(listCompanies));
companyRouter.post(
  "/",
  requireRoles(...COMPANY_WRITE_ROLES),
  asyncHandler(createCompany)
);
companyRouter.get("/:id", asyncHandler(getCompanyById));
companyRouter.put(
  "/:id",
  requireRoles(...COMPANY_WRITE_ROLES),
  asyncHandler(updateCompany)
);
companyRouter.put(
  "/:id/status",
  requireRoles("SUPER_ADMIN", "COLLEGE_ADMIN", "PLACEMENT_OFFICER"),
  asyncHandler(updateCompanyStatus)
);
companyRouter.post(
  "/:id/hr-contacts",
  requireRoles(...COMPANY_WRITE_ROLES),
  asyncHandler(addHrContact)
);
companyRouter.put(
  "/:id/hr-contacts/:contactId",
  requireRoles(...COMPANY_WRITE_ROLES),
  asyncHandler(updateHrContact)
);
companyRouter.delete(
  "/:id/hr-contacts/:contactId",
  requireRoles(...COMPANY_WRITE_ROLES),
  asyncHandler(deleteHrContact)
);
