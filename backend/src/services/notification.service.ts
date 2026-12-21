import type { Types } from "mongoose";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { sendNotificationEmail } from "./email.service.js";

export interface NotifyUserParams {
  collegeId: Types.ObjectId | string;
  userId?: Types.ObjectId | string | null;
  title: string;
  message: string;
  type: string;
  metadata?: Record<string, unknown>;
  sendEmail?: boolean;
}

export async function notifyUser(params: NotifyUserParams): Promise<void> {
  if (!params.userId) {
    return;
  }

  await Notification.create({
    collegeId: params.collegeId,
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    isRead: false,
    metadata: params.metadata,
  });

  if (params.sendEmail) {
    const user = await User.findById(params.userId).select("name email").lean();
    if (user?.email) {
      await sendNotificationEmail({
        to: user.email,
        name: user.name,
        subject: params.title,
        message: params.message,
      }).catch(() => {
        // Non-fatal: in-app notification is already persisted.
      });
    }
  }
}
