import type { Types } from "mongoose";
import { AuditLog } from "../models/AuditLog.js";

export interface RecordAuditParams {
  collegeId?: Types.ObjectId | string | null;
  actorId?: Types.ObjectId | string | null;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

export async function recordAudit(params: RecordAuditParams): Promise<void> {
  await AuditLog.create({
    collegeId: params.collegeId ?? null,
    actorId: params.actorId ?? null,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    metadata: params.metadata,
    ipAddress: params.ipAddress,
  });
}
