import { z } from "zod";
import { USER_ROLES } from "../enums.js";

export const RegisterSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(150),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
    role: z.enum(USER_ROLES).optional(),
    collegeCode: z.string().trim().toUpperCase().min(2).max(32).optional(),
    collegeId: z.string().trim().optional(),
  })
  .strict();

export const LoginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(1).max(128),
  })
  .strict();

export const VerifyOtpSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    otp: z.string().trim().regex(/^\d{6}$/, "OTP must be a 6-digit code"),
    purpose: z
      .enum(["EMAIL_VERIFICATION", "PASSWORD_RESET"])
      .default("EMAIL_VERIFICATION"),
  })
  .strict();

export const ResendOtpSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    purpose: z
      .enum(["EMAIL_VERIFICATION", "PASSWORD_RESET"])
      .default("EMAIL_VERIFICATION"),
  })
  .strict();

export const ForgotPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
  })
  .strict();

export const ResetPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    otp: z.string().trim().regex(/^\d{6}$/, "OTP must be a 6-digit code"),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
  })
  .strict();

export const RefreshTokenSchema = z
  .object({
    refreshToken: z.string().min(1).optional(),
  })
  .strict();

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128),
  })
  .strict();

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type VerifyOtpInput = z.infer<typeof VerifyOtpSchema>;
export type ResendOtpInput = z.infer<typeof ResendOtpSchema>;
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;
