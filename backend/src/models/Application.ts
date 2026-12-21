import {
  APPLICATION_STAGES,
  type ApplicationStage,
  type EligibilityResult,
} from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface IApplicationStageHistory {
  fromStatus: ApplicationStage | null;
  toStatus: ApplicationStage;
  remarks?: string;
  changedBy: Types.ObjectId;
  changedAt: Date;
}

export interface IApplication extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  applicationCode: string;
  jobId: Types.ObjectId;
  driveId?: Types.ObjectId | null;
  candidateId: Types.ObjectId;
  companyId: Types.ObjectId;
  status: ApplicationStage;
  eligibilitySnapshot: EligibilityResult;
  appliedAt: Date;
  stageHistory: IApplicationStageHistory[];
  createdAt: Date;
  updatedAt: Date;
}

const StageHistorySchema = new Schema<IApplicationStageHistory>(
  {
    fromStatus: { type: String, enum: [...APPLICATION_STAGES, null], default: null },
    toStatus: { type: String, enum: APPLICATION_STAGES, required: true },
    remarks: { type: String, trim: true, maxlength: 500 },
    changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ApplicationSchema = new Schema<IApplication>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    applicationCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    driveId: {
      type: Schema.Types.ObjectId,
      ref: "PlacementDrive",
      default: null,
    },
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
    },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    status: {
      type: String,
      enum: APPLICATION_STAGES,
      default: "APPLIED",
      index: true,
    },
    eligibilitySnapshot: { type: Schema.Types.Mixed, required: true },
    appliedAt: { type: Date, default: Date.now },
    stageHistory: { type: [StageHistorySchema], default: [] },
  },
  { timestamps: true }
);

ApplicationSchema.index(
  { collegeId: 1, jobId: 1, candidateId: 1 },
  { unique: true }
);
ApplicationSchema.index({ collegeId: 1, applicationCode: 1 }, { unique: true });
ApplicationSchema.index({ collegeId: 1, candidateId: 1 });

export const Application = model<IApplication>(
  "Application",
  ApplicationSchema
);
