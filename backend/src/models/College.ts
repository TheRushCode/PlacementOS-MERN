import { RECORD_STATUSES, type RecordStatus } from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface IDepartment {
  name: string;
  code: string;
  hodName?: string;
}

export interface ICourse {
  name: string;
  code: string;
  durationYears: number;
}

export interface IBatch {
  label: string;
  passingYear: number;
  isActive: boolean;
}

export interface ICollege extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  name: string;
  code: string;
  domain?: string;
  status: RecordStatus;
  placementPolicy: {
    maxOffersPerStudent: number;
    allowOffCampus: boolean;
    requireProfileVerification: boolean;
  };
  branding: {
    primaryColor: string;
    logoUrl?: string;
  };
  departments: IDepartment[];
  courses: ICourse[];
  batches: IBatch[];
  createdAt: Date;
  updatedAt: Date;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    hodName: { type: String, trim: true },
  },
  { _id: false }
);

const CourseSchema = new Schema<ICourse>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    durationYears: { type: Number, default: 4, min: 1, max: 6 },
  },
  { _id: false }
);

const BatchSchema = new Schema<IBatch>(
  {
    label: { type: String, required: true, trim: true },
    passingYear: { type: Number, required: true },
    isActive: { type: Boolean, default: true },
  },
  { _id: false }
);

const CollegeSchema = new Schema<ICollege>(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 32,
    },
    domain: { type: String, trim: true, lowercase: true, maxlength: 150 },
    status: {
      type: String,
      enum: RECORD_STATUSES,
      default: "ACTIVE",
      index: true,
    },
    placementPolicy: {
      maxOffersPerStudent: { type: Number, default: 2, min: 1, max: 10 },
      allowOffCampus: { type: Boolean, default: true },
      requireProfileVerification: { type: Boolean, default: true },
    },
    branding: {
      primaryColor: { type: String, default: "#3b82f6" },
      logoUrl: { type: String },
    },
    departments: { type: [DepartmentSchema], default: [] },
    courses: { type: [CourseSchema], default: [] },
    batches: { type: [BatchSchema], default: [] },
  },
  { timestamps: true }
);

export const College = model<ICollege>("College", CollegeSchema);
