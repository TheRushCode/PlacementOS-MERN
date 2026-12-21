import {
  JOINING_STATUSES,
  OFFER_STATUSES,
  type JoiningStatus,
  type OfferStatus,
} from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface IOffer extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  offerCode: string;
  applicationId: Types.ObjectId;
  jobId: Types.ObjectId;
  companyId: Types.ObjectId;
  candidateId: Types.ObjectId;
  roleTitle: string;
  ctc: number;
  stipend?: number | null;
  joiningDate?: Date;
  offerLetterUrl?: string;
  status: OfferStatus;
  joiningStatus: JoiningStatus;
  remarks?: string;
  issuedBy: Types.ObjectId;
  respondedAt?: Date;
  joinedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OfferSchema = new Schema<IOffer>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    offerCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
      unique: true,
    },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    companyId: { type: Schema.Types.ObjectId, ref: "Company", required: true },
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
    },
    roleTitle: { type: String, required: true, trim: true, maxlength: 150 },
    ctc: { type: Number, required: true, min: 0 },
    stipend: { type: Number, default: null },
    joiningDate: { type: Date },
    offerLetterUrl: { type: String, trim: true },
    status: {
      type: String,
      enum: OFFER_STATUSES,
      default: "ISSUED",
      index: true,
    },
    joiningStatus: {
      type: String,
      enum: JOINING_STATUSES,
      default: "PENDING",
    },
    remarks: { type: String, trim: true, maxlength: 500 },
    issuedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    respondedAt: { type: Date },
    joinedAt: { type: Date },
  },
  { timestamps: true }
);

OfferSchema.index({ collegeId: 1, offerCode: 1 }, { unique: true });
OfferSchema.index({ collegeId: 1, candidateId: 1 });

export const Offer = model<IOffer>("Offer", OfferSchema);
