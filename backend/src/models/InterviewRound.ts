import {
  INTERVIEW_MODES,
  INTERVIEW_RESULTS,
  INTERVIEW_ROUND_TYPES,
  type InterviewMode,
  type InterviewResult,
  type InterviewRoundType,
} from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface IInterviewRound extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  applicationId: Types.ObjectId;
  jobId: Types.ObjectId;
  candidateId: Types.ObjectId;
  roundNumber: number;
  roundType: InterviewRoundType;
  scheduledAt: Date;
  mode: InterviewMode;
  meetingOrLocation?: string;
  interviewerName?: string;
  feedback?: string;
  score?: number | null;
  result: InterviewResult;
  evaluatedBy?: Types.ObjectId | null;
  evaluatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InterviewRoundSchema = new Schema<IInterviewRound>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    candidateId: {
      type: Schema.Types.ObjectId,
      ref: "Candidate",
      required: true,
    },
    roundNumber: { type: Number, required: true, min: 1 },
    roundType: {
      type: String,
      enum: INTERVIEW_ROUND_TYPES,
      default: "TECHNICAL",
    },
    scheduledAt: { type: Date, required: true },
    mode: {
      type: String,
      enum: INTERVIEW_MODES,
      default: "ONLINE",
    },
    meetingOrLocation: { type: String, trim: true, maxlength: 255 },
    interviewerName: { type: String, trim: true, maxlength: 120 },
    feedback: { type: String, trim: true, maxlength: 2000 },
    score: { type: Number, default: null },
    result: {
      type: String,
      enum: INTERVIEW_RESULTS,
      default: "PENDING",
      index: true,
    },
    evaluatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    evaluatedAt: { type: Date },
  },
  { timestamps: true }
);

InterviewRoundSchema.index(
  { applicationId: 1, roundNumber: 1 },
  { unique: true }
);
InterviewRoundSchema.index({ collegeId: 1, jobId: 1 });

export const InterviewRound = model<IInterviewRound>(
  "InterviewRound",
  InterviewRoundSchema
);
