import { USER_ROLES, type UserRole } from "@placementos/shared";
import { Schema, model, type Document, type Types } from "mongoose";

export interface IRefreshTokenEntry {
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface IUser extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  collegeId?: Types.ObjectId | null;
  isEmailVerified: boolean;
  isActive: boolean;
  refreshTokens: IRefreshTokenEntry[];
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RefreshTokenSchema = new Schema<IRefreshTokenEntry>(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
      default: "STUDENT",
      index: true,
    },
    collegeId: {
      type: Schema.Types.ObjectId,
      ref: "College",
      default: null,
      index: true,
    },
    isEmailVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
    refreshTokens: { type: [RefreshTokenSchema], default: [] },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.pre("validate", function (next) {
  if (this.role !== "SUPER_ADMIN" && !this.collegeId) {
    next(new Error("collegeId is required for all non-SUPER_ADMIN users."));
    return;
  }
  next();
});

UserSchema.index({ collegeId: 1, role: 1 });

export const User = model<IUser>("User", UserSchema);
