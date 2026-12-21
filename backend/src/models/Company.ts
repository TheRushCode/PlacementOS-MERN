import { COMPANY_TIERS } from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export type CompanyTier = (typeof COMPANY_TIERS)[number];

export interface IHrContact {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  designation?: string;
  isPrimary: boolean;
}

export interface ICompany extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  companyCode: string;
  name: string;
  industry?: string;
  website?: string;
  location?: string;
  tier: CompanyTier;
  hrContacts: IHrContact[];
  isActive: boolean;
  deactivatedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const HrContactSchema = new Schema<IHrContact>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
    },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    designation: { type: String, trim: true, maxlength: 100 },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: true }
);

const CompanySchema = new Schema<ICompany>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    companyCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 30,
    },
    name: { type: String, required: true, trim: true, maxlength: 180 },
    industry: { type: String, trim: true, maxlength: 100 },
    website: { type: String, trim: true, maxlength: 200 },
    location: { type: String, trim: true, maxlength: 120 },
    tier: {
      type: String,
      enum: COMPANY_TIERS,
      default: "STANDARD",
    },
    hrContacts: { type: [HrContactSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    deactivatedAt: { type: Date },
  },
  { timestamps: true }
);

CompanySchema.index({ collegeId: 1, companyCode: 1 }, { unique: true });
CompanySchema.index({ collegeId: 1, name: 1 }, { unique: true });

export const Company = model<ICompany>("Company", CompanySchema);
