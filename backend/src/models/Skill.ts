import { Schema, model, type Document, type Types } from "mongoose";

export interface ISkill extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  collegeId?: Types.ObjectId | null;
  name: string;
  normalizedName: string;
  category?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SkillSchema = new Schema<ISkill>(
  {
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    normalizedName: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    category: { type: String, trim: true, maxlength: 60 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

SkillSchema.pre("validate", function (next) {
  if (this.name) {
    this.normalizedName = this.name.trim().toLowerCase();
  }
  next();
});

SkillSchema.index({ collegeId: 1, normalizedName: 1 }, { unique: true });

export const Skill = model<ISkill>("Skill", SkillSchema);
