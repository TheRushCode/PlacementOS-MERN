import {
  EMPLOYMENT_TYPES,
  JOB_STATUSES,
  PROFICIENCY_LEVELS,
  WORK_MODES,
  type EmploymentType,
  type JobStatus,
  type ProficiencyLevel,
  type WorkMode,
} from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface IJobRequiredSkill {
  skillId: Types.ObjectId;
  mandatory: boolean;
  minProficiency?: ProficiencyLevel;
}

export interface IEligibilityCriteria {
  minCgpa?: number | null;
  minPercentage?: number | null;
  minTenthPercentage?: number | null;
  minTwelfthPercentage?: number | null;
  minDiplomaPercentage?: number | null;
  maxActiveBacklogs: number;
  maxHistoryBacklogs?: number | null;
  allowedBranches: string[];
  allowedGraduationYears: number[];
  allowedQualificationIds: Types.ObjectId[];
  allowedQualifications: string[];
  allowAlreadyPlaced: boolean;
  requireVerifiedProfile: boolean;
  minExperienceYears: number;
  requiredTechnology?: string | null;
}

export interface IJob extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  jobCode: string;
  companyId: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  description?: string;
  jobType: EmploymentType;
  workMode: WorkMode;
  location: string;
  ctcMin?: number | null;
  ctcMax?: number | null;
  stipend?: number | null;
  openings: number;
  postedDate: Date;
  applicationDeadline: Date;
  status: JobStatus;
  publishedAt?: Date;
  closedAt?: Date;
  archivedAt?: Date;
  eligibilityCriteria: IEligibilityCriteria;
  requiredSkills: IJobRequiredSkill[];
  createdAt: Date;
  updatedAt: Date;
}

const JobRequiredSkillSchema = new Schema<IJobRequiredSkill>(
  {
    skillId: { type: Schema.Types.ObjectId, ref: "Skill", required: true },
    mandatory: { type: Boolean, default: true },
    minProficiency: { type: String, enum: PROFICIENCY_LEVELS },
  },
  { _id: false }
);

const EligibilityCriteriaSchema = new Schema<IEligibilityCriteria>(
  {
    minCgpa: { type: Number, default: null },
    minPercentage: { type: Number, default: null },
    minTenthPercentage: { type: Number, default: null },
    minTwelfthPercentage: { type: Number, default: null },
    minDiplomaPercentage: { type: Number, default: null },
    maxActiveBacklogs: { type: Number, default: 0, min: 0 },
    maxHistoryBacklogs: { type: Number, default: null },
    allowedBranches: { type: [String], default: [] },
    allowedGraduationYears: { type: [Number], default: [] },
    allowedQualificationIds: {
      type: [Schema.Types.ObjectId],
      ref: "Qualification",
      default: [],
    },
    allowedQualifications: { type: [String], default: [] },
    allowAlreadyPlaced: { type: Boolean, default: false },
    requireVerifiedProfile: { type: Boolean, default: true },
    minExperienceYears: { type: Number, default: 0, min: 0 },
    requiredTechnology: { type: String, default: null, trim: true },
  },
  { _id: false }
);

const JobSchema = new Schema<IJob>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    jobCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 5000 },
    jobType: {
      type: String,
      enum: EMPLOYMENT_TYPES,
      default: "FULL_TIME",
    },
    workMode: {
      type: String,
      enum: WORK_MODES,
      default: "ON_SITE",
    },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    ctcMin: { type: Number, default: null },
    ctcMax: { type: Number, default: null },
    stipend: { type: Number, default: null },
    openings: { type: Number, required: true, min: 1, default: 1 },
    postedDate: { type: Date, default: Date.now },
    applicationDeadline: { type: Date, required: true },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: "DRAFT",
    },
    publishedAt: { type: Date },
    closedAt: { type: Date },
    archivedAt: { type: Date },
    eligibilityCriteria: {
      type: EligibilityCriteriaSchema,
      default: () => ({}),
    },
    requiredSkills: { type: [JobRequiredSkillSchema], default: [] },
  },
  { timestamps: true }
);

JobSchema.index({ collegeId: 1, jobCode: 1 }, { unique: true });
JobSchema.index({ collegeId: 1, status: 1 });
JobSchema.index({ collegeId: 1, companyId: 1 });
JobSchema.index({ collegeId: 1, applicationDeadline: 1 });

export const Job = model<IJob>("Job", JobSchema);
