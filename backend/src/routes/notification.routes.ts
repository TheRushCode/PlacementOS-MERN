import { Router } from "express";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/notification.controller.js";
import { requireAuth, requireTenant } from "../middleware/auth.middleware.js";
import { asyncHandler } from "../utils/http.js";

export const notificationRouter = Router();

notificationRouter.use(requireAuth, requireTenant);

notificationRouter.get("/", asyncHandler(listMyNotifications));
notificationRouter.patch("/:id/read", asyncHandler(markNotificationRead));
notificationRouter.post("/read-all", asyncHandler(markAllNotificationsRead));
