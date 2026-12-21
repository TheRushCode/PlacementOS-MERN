import { QUALIFICATION_LEVELS } from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export type QualificationLevel = (typeof QUALIFICATION_LEVELS)[number];

export interface IQualification extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId: Types.ObjectId;
  name: string;
  code: string;
  level: QualificationLevel;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const QualificationSchema = new Schema<IQualification>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 24,
    },
    level: {
      type: String,
      enum: QUALIFICATION_LEVELS,
      default: "UNDERGRADUATE",
    },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

QualificationSchema.index({ collegeId: 1, code: 1 }, { unique: true });
QualificationSchema.index({ collegeId: 1, name: 1 }, { unique: true });

export const Qualification = model<IQualification>(
  "Qualification",
  QualificationSchema
);
