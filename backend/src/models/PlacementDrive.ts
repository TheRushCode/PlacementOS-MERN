import {
  DRIVE_STATUSES,
  DRIVE_TYPES,
  type DriveStatus,
  type DriveType,
} from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface IPlacementDrive extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  driveCode: string;
  title: string;
  jobId: Types.ObjectId;
  companyId: Types.ObjectId;
  driveType: DriveType;
  startDate: Date;
  endDate: Date;
  venueOrLink?: string;
  status: DriveStatus;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PlacementDriveSchema = new Schema<IPlacementDrive>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    driveCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    driveType: {
      type: String,
      enum: DRIVE_TYPES,
      default: "ON_CAMPUS",
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    venueOrLink: { type: String, trim: true, maxlength: 255 },
    status: {
      type: String,
      enum: DRIVE_STATUSES,
      default: "SCHEDULED",
      index: true,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

PlacementDriveSchema.index({ collegeId: 1, driveCode: 1 }, { unique: true });
PlacementDriveSchema.index({ collegeId: 1, jobId: 1 });

export const PlacementDrive = model<IPlacementDrive>(
  "PlacementDrive",
  PlacementDriveSchema
);
