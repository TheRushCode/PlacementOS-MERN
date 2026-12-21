import type { Request, Response } from "express";
import { Types } from "mongoose";
import { AppError } from "../middleware/errorHandler.js";
import { Notification } from "../models/Notification.js";
import {
  assertValidObjectId,
  parsePagination,
  resolveTenantObjectId,
} from "../utils/http.js";

export async function listMyNotifications(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const { page, limit, skip } = parsePagination(req.query);
  const userId = new Types.ObjectId(req.user!.userId);

  const filter: Record<string, unknown> = { collegeId, userId };
  if (req.query.unreadOnly === "true") {
    filter.isRead = false;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ collegeId, userId, isRead: false }),
  ]);

  res.status(200).json({ items, total, unreadCount, page, limit });
}

export async function markNotificationRead(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const id = assertValidObjectId(
    String(req.params.id ?? ""),
    "notification ID"
  );
  const userId = new Types.ObjectId(req.user!.userId);

  const notification = await Notification.findOneAndUpdate(
    { _id: id, collegeId, userId },
    { $set: { isRead: true } },
    { new: true }
  );

  if (!notification) {
    throw new AppError(404, "Notification not found.", "NOTIFICATION_NOT_FOUND");
  }

  res.status(200).json({ notification });
}

export async function markAllNotificationsRead(
  req: Request,
  res: Response
): Promise<void> {
  const collegeId = resolveTenantObjectId(req);
  const userId = new Types.ObjectId(req.user!.userId);

  const result = await Notification.updateMany(
    { collegeId, userId, isRead: false },
    { $set: { isRead: true } }
  );

  res.status(200).json({ modifiedCount: result.modifiedCount });
}
