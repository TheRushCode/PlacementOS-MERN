import { Schema, model, type Document, type Types } from "mongoose";

export interface IAuditLog extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId?: Types.ObjectId | null;
  actorId?: Types.ObjectId | null;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    collegeId: { type: Schema.Types.ObjectId, ref: "College", default: null, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    entityType: { type: String, required: true, trim: true, maxlength: 60 },
    entityId: { type: String, trim: true, maxlength: 80 },
    metadata: { type: Schema.Types.Mixed },
    ipAddress: { type: String, trim: true, maxlength: 64 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AuditLogSchema.index({ collegeId: 1, entityType: 1, createdAt: -1 });

export const AuditLog = model<IAuditLog>("AuditLog", AuditLogSchema);
