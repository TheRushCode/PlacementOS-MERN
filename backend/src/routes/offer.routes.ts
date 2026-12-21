import { Router } from "express";
import {
  issueOffer,
  listOffers,
  respondToOffer,
  updateJoiningStatus,
} from "../controllers/offer.controller.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const offerRouter = Router();

offerRouter.use(requireAuth, requireTenant);

const OFFER_STAFF_ROLES = [
  "SUPER_ADMIN",
  "COLLEGE_ADMIN",
  "PLACEMENT_OFFICER",
] as const;

offerRouter.get("/", asyncHandler(listOffers));
offerRouter.post(
  "/",
  requireRoles(...OFFER_STAFF_ROLES),
  asyncHandler(issueOffer)
);
offerRouter.post("/:id/respond", asyncHandler(respondToOffer));
offerRouter.patch(
  "/:id/joining",
  requireRoles(...OFFER_STAFF_ROLES),
  asyncHandler(updateJoiningStatus)
);
