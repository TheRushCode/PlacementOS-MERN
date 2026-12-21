import {
  PLACEMENT_STATUSES,
  PROFICIENCY_LEVELS,
  VERIFICATION_STATUSES,
  type PlacementStatus,
  type ProficiencyLevel,
  type VerificationStatus,
} from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface ICandidateSkill {
  skillId: Types.ObjectId;
  proficiencyLevel: ProficiencyLevel;
  yearsExperience: number;
  isPrimary: boolean;
  verified: boolean;
}

export interface ICandidateDocument {
  name: string;
  url: string;
  type: string;
  uploadedAt: Date;
}

export interface ICandidate extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  userId?: Types.ObjectId | null;
  candidateCode: string;
  rollNumber?: string;
  fullName: string;
  email: string;
  mobile: string;
  dateOfBirth?: Date;
  gender?: string;
  qualificationId?: Types.ObjectId | null;
  qualification: string;
  branch?: string;
  course?: string;
  passingYear: number;
  tenthPercentage?: number | null;
  twelfthPercentage?: number | null;
  diplomaPercentage?: number | null;
  percentage?: number | null;
  cgpa?: number | null;
  backlogCount: number;
  historyBacklogCount: number;
  experienceYears: number;
  primaryTechnology?: string;
  currentLocation?: string;
  preferredLocation?: string;
  skills: ICandidateSkill[];
  resumeUrl?: string;
  documents: ICandidateDocument[];
  verificationStatus: VerificationStatus;
  verificationRemarks?: string;
  placementStatus: PlacementStatus;
  isActive: boolean;
  deactivatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CandidateSkillSchema = new Schema<ICandidateSkill>(
  {
    skillId: { type: Schema.Types.ObjectId, ref: "Skill", required: true },
    proficiencyLevel: {
      type: String,
      enum: PROFICIENCY_LEVELS,
      default: "INTERMEDIATE",
    },
    yearsExperience: { type: Number, default: 0, min: 0 },
    isPrimary: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
  },
  { _id: false }
);

const CandidateDocumentSchema = new Schema<ICandidateDocument>(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CandidateSchema = new Schema<ICandidate>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    candidateCode: { type: String, required: true, trim: true, maxlength: 30 },
    rollNumber: { type: String, trim: true, maxlength: 40 },
    fullName: { type: String, required: true, trim: true, maxlength: 150 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
    },
    mobile: { type: String, required: true, trim: true, maxlength: 20 },
    dateOfBirth: { type: Date },
    gender: { type: String, trim: true, maxlength: 20 },
    qualificationId: {
      type: Schema.Types.ObjectId,
      ref: "Qualification",
      default: null,
    },
    qualification: { type: String, required: true, trim: true, maxlength: 80 },
    branch: { type: String, trim: true, maxlength: 80 },
    course: { type: String, trim: true, maxlength: 80 },
    passingYear: { type: Number, required: true, index: true },
    tenthPercentage: { type: Number, default: null },
    twelfthPercentage: { type: Number, default: null },
    diplomaPercentage: { type: Number, default: null },
    percentage: { type: Number, default: null },
    cgpa: { type: Number, default: null },
    backlogCount: { type: Number, default: 0, min: 0 },
    historyBacklogCount: { type: Number, default: 0, min: 0 },
    experienceYears: { type: Number, default: 0, min: 0 },
    primaryTechnology: { type: String, trim: true, maxlength: 80 },
    currentLocation: { type: String, trim: true, maxlength: 100 },
    preferredLocation: { type: String, trim: true, maxlength: 100 },
    skills: { type: [CandidateSkillSchema], default: [] },
    resumeUrl: { type: String, trim: true },
    documents: { type: [CandidateDocumentSchema], default: [] },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: "PENDING",
      index: true,
    },
    verificationRemarks: { type: String, trim: true, maxlength: 500 },
    placementStatus: {
      type: String,
      enum: PLACEMENT_STATUSES,
      default: "NOT_PLACED",
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    deactivatedAt: { type: Date },
  },
  { timestamps: true }
);

CandidateSchema.index({ collegeId: 1, candidateCode: 1 }, { unique: true });
CandidateSchema.index({ collegeId: 1, email: 1 }, { unique: true });
CandidateSchema.index({ collegeId: 1, mobile: 1 }, { unique: true });
CandidateSchema.index({ collegeId: 1, branch: 1, passingYear: 1 });

export const Candidate = model<ICandidate>("Candidate", CandidateSchema);
