import crypto from "node:crypto";
import {
  ChangePasswordSchema,
  ForgotPasswordSchema,
  LoginSchema,
  RegisterSchema,
  ResendOtpSchema,
  ResetPasswordSchema,
  VerifyOtpSchema,
} from "@placementos/shared";
import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../middleware/errorHandler.js";
import { College } from "../models/College.js";
import { OtpToken, type OtpPurpose } from "../models/OtpToken.js";
import { User, type IUser } from "../models/User.js";
import { recordAudit } from "../services/audit.service.js";
import { sendOtpEmail } from "../services/email.service.js";
import {
  REFRESH_COOKIE_NAME,
  clearRefreshCookie,
  hashToken,
  setRefreshCookie,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../services/jwt.service.js";

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const REFRESH_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 12;

function assertValidOrigin(req: Request): void {
  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  let requestOrigin: string | null = null;
  if (typeof req.headers.origin === "string" && req.headers.origin.trim()) {
    requestOrigin = req.headers.origin.trim();
  } else if (
    typeof req.headers.referer === "string" &&
    req.headers.referer.trim()
  ) {
    try {
      requestOrigin = new URL(req.headers.referer).origin;
    } catch {
      throw new AppError(403, "Invalid Referer header.", "CSRF_ORIGIN_INVALID");
    }
  }

  if (!requestOrigin) {
    if (env.NODE_ENV === "production") {
      throw new AppError(
        403,
        "Origin header is required for cookie-authenticated requests.",
        "CSRF_ORIGIN_INVALID"
      );
    }
    return;
  }

  if (!allowedOrigins.includes(requestOrigin)) {
    throw new AppError(
      403,
      "Request origin is not in the allowed CORS_ORIGIN list.",
      "CSRF_ORIGIN_INVALID"
    );
  }
}

function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    collegeId: user.collegeId ? user.collegeId.toString() : null,
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}

async function createAndSendOtp(
  user: IUser,
  purpose: OtpPurpose
): Promise<void> {
  await OtpToken.deleteMany({ email: user.email, purpose });
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = await bcrypt.hash(otp, BCRYPT_ROUNDS);

  await OtpToken.create({
    userId: user._id,
    email: user.email,
    otpHash,
    purpose,
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
    attempts: 0,
  });

  await sendOtpEmail({
    to: user.email,
    name: user.name,
    otp,
    purpose,
  });
}

export async function register(req: Request, res: Response): Promise<void> {
  const input = RegisterSchema.parse(req.body);

  if (input.role && input.role !== "STUDENT") {
    throw new AppError(
      403,
      "Public registration is restricted to STUDENT accounts.",
      "FORBIDDEN_ROLE"
    );
  }

  const existing = await User.findOne({ email: input.email }).lean();
  if (existing) {
    throw new AppError(409, "Email is already registered.", "EMAIL_EXISTS");
  }

  const college = input.collegeId
    ? await College.findOne({ _id: input.collegeId, status: "ACTIVE" })
    : input.collegeCode
      ? await College.findOne({ code: input.collegeCode, status: "ACTIVE" })
      : null;

  if (!college) {
    throw new AppError(
      400,
      "Valid active collegeId or collegeCode is required.",
      "INVALID_COLLEGE"
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    role: "STUDENT",
    collegeId: college._id,
    isEmailVerified: false,
    isActive: true,
  });

  await createAndSendOtp(user, "EMAIL_VERIFICATION");

  await recordAudit({
    collegeId: college._id,
    actorId: user._id,
    action: "USER_REGISTERED",
    entityType: "User",
    entityId: user._id.toString(),
    metadata: { role: user.role },
    ipAddress: req.ip,
  });

  res.status(201).json({
    message: "Registration successful. Please verify your email using the OTP sent.",
    user: sanitizeUser(user),
  });
}

export async function verifyOtp(req: Request, res: Response): Promise<void> {
  const input = VerifyOtpSchema.parse(req.body);

  const tokenDoc = await OtpToken.findOne({
    email: input.email,
    purpose: input.purpose,
  });

  if (!tokenDoc || tokenDoc.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, "OTP is invalid or has expired.", "INVALID_OTP");
  }

  if (tokenDoc.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      429,
      "Maximum OTP verification attempts exceeded. Please request a new code.",
      "OTP_ATTEMPTS_EXCEEDED"
    );
  }

  const matches = await bcrypt.compare(input.otp, tokenDoc.otpHash);
  if (!matches) {
    tokenDoc.attempts += 1;
    await tokenDoc.save();
    throw new AppError(400, "Invalid OTP code.", "INVALID_OTP");
  }

  const user = await User.findById(tokenDoc.userId);
  if (!user) {
    throw new AppError(404, "User account not found.", "USER_NOT_FOUND");
  }

  if (input.purpose === "EMAIL_VERIFICATION") {
    user.isEmailVerified = true;
    await user.save();
    await OtpToken.deleteOne({ _id: tokenDoc._id });

    await recordAudit({
      collegeId: user.collegeId ?? null,
      actorId: user._id,
      action: "EMAIL_VERIFIED",
      entityType: "User",
      entityId: user._id.toString(),
      ipAddress: req.ip,
    });
  }

  res.status(200).json({
    message: "OTP verified successfully.",
    verified: true,
  });
}

export async function resendOtp(req: Request, res: Response): Promise<void> {
  const input = ResendOtpSchema.parse(req.body);
  const user = await User.findOne({ email: input.email });

  if (!user) {
    throw new AppError(404, "User account not found.", "USER_NOT_FOUND");
  }

  if (input.purpose === "EMAIL_VERIFICATION" && user.isEmailVerified) {
    throw new AppError(400, "Email is already verified.", "ALREADY_VERIFIED");
  }

  await createAndSendOtp(user, input.purpose);

  res.status(200).json({
    message: "A new verification code has been sent.",
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = LoginSchema.parse(req.body);
  const user = await User.findOne({ email: input.email });

  if (!user) {
    throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const validPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!validPassword) {
    throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  if (!user.isActive) {
    throw new AppError(403, "Your account is inactive.", "ACCOUNT_INACTIVE");
  }

  if (!user.isEmailVerified) {
    throw new AppError(
      403,
      "Please verify your email before logging in.",
      "EMAIL_NOT_VERIFIED"
    );
  }

  const accessToken = signAccessToken({
    userId: user._id.toString(),
    role: user.role,
    collegeId: user.collegeId ? user.collegeId.toString() : null,
  });

  const refreshToken = signRefreshToken({
    userId: user._id.toString(),
    tokenId: crypto.randomUUID(),
  });

  const now = new Date();
  user.refreshTokens = [
    ...user.refreshTokens
      .filter((entry) => entry.expiresAt.getTime() > now.getTime())
      .slice(-4),
    {
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(now.getTime() + REFRESH_EXPIRY_MS),
      createdAt: now,
    },
  ];
  user.lastLoginAt = now;
  await user.save();

  setRefreshCookie(res, refreshToken);

  await recordAudit({
    collegeId: user.collegeId ?? null,
    actorId: user._id,
    action: "USER_LOGIN",
    entityType: "User",
    entityId: user._id.toString(),
    ipAddress: req.ip,
  });

  res.status(200).json({
    accessToken,
    user: sanitizeUser(user),
  });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  assertValidOrigin(req);
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  const bodyToken =
    req.body && typeof req.body === "object"
      ? (req.body as { refreshToken?: string }).refreshToken
      : undefined;
  const rawToken = cookieToken ?? bodyToken;

  if (!rawToken) {
    throw new AppError(401, "Refresh token is required.", "REFRESH_REQUIRED");
  }

  let payload: ReturnType<typeof verifyRefreshToken>;
  try {
    payload = verifyRefreshToken(rawToken);
  } catch {
    clearRefreshCookie(res);
    throw new AppError(401, "Invalid or expired refresh token.", "INVALID_REFRESH");
  }

  const user = await User.findById(payload.userId);
  if (!user || !user.isActive) {
    clearRefreshCookie(res);
    throw new AppError(401, "User session is no longer valid.", "INVALID_REFRESH");
  }

  const incomingHash = hashToken(rawToken);
  const now = new Date();
  const matchingIndex = user.refreshTokens.findIndex(
    (entry) =>
      entry.tokenHash === incomingHash && entry.expiresAt.getTime() > now.getTime()
  );

  if (matchingIndex === -1) {
    clearRefreshCookie(res);
    throw new AppError(401, "Refresh token has been revoked.", "TOKEN_REVOKED");
  }

  const newAccessToken = signAccessToken({
    userId: user._id.toString(),
    role: user.role,
    collegeId: user.collegeId ? user.collegeId.toString() : null,
  });

  const newRefreshToken = signRefreshToken({
    userId: user._id.toString(),
    tokenId: crypto.randomUUID(),
  });

  user.refreshTokens = [
    ...user.refreshTokens.filter(
      (entry, idx) =>
        idx !== matchingIndex && entry.expiresAt.getTime() > now.getTime()
    ),
    {
      tokenHash: hashToken(newRefreshToken),
      expiresAt: new Date(now.getTime() + REFRESH_EXPIRY_MS),
      createdAt: now,
    },
  ];
  await user.save();

  setRefreshCookie(res, newRefreshToken);

  res.status(200).json({
    accessToken: newAccessToken,
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  assertValidOrigin(req);
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  const bodyToken =
    req.body && typeof req.body === "object"
      ? (req.body as { refreshToken?: string }).refreshToken
      : undefined;
  const rawToken = cookieToken ?? bodyToken;

  if (rawToken) {
    try {
      const payload = verifyRefreshToken(rawToken);
      const tokenHash = hashToken(rawToken);
      const user = await User.findById(payload.userId);
      if (user) {
        user.refreshTokens = user.refreshTokens.filter(
          (entry) => entry.tokenHash !== tokenHash
        );
        await user.save();

        await recordAudit({
          collegeId: user.collegeId ?? null,
          actorId: user._id,
          action: "USER_LOGOUT",
          entityType: "User",
          entityId: user._id.toString(),
          ipAddress: req.ip,
        });
      }
    } catch {
      // Ignore invalid token on logout; cookie will still be cleared.
    }
  }

  clearRefreshCookie(res);
  res.status(204).send();
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }

  const user = await User.findById(req.user.userId);
  if (!user) {
    throw new AppError(404, "User not found.", "USER_NOT_FOUND");
  }

  const college = user.collegeId
    ? await College.findById(user.collegeId)
        .select("_id name code status branding placementPolicy")
        .lean()
    : null;

  res.status(200).json({
    user: sanitizeUser(user),
    college,
  });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const input = ForgotPasswordSchema.parse(req.body);
  const user = await User.findOne({ email: input.email });

  if (user && user.isActive) {
    await createAndSendOtp(user, "PASSWORD_RESET");
  }

  res.status(200).json({
    message: "If an account exists for that email, a reset code has been sent.",
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const input = ResetPasswordSchema.parse(req.body);

  const tokenDoc = await OtpToken.findOne({
    email: input.email,
    purpose: "PASSWORD_RESET",
  });

  if (!tokenDoc || tokenDoc.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, "Reset OTP is invalid or has expired.", "INVALID_OTP");
  }

  if (tokenDoc.attempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError(
      429,
      "Maximum OTP attempts exceeded. Please request a new reset code.",
      "OTP_ATTEMPTS_EXCEEDED"
    );
  }

  const matches = await bcrypt.compare(input.otp, tokenDoc.otpHash);
  if (!matches) {
    tokenDoc.attempts += 1;
    await tokenDoc.save();
    throw new AppError(400, "Invalid reset OTP code.", "INVALID_OTP");
  }

  const user = await User.findById(tokenDoc.userId);
  if (!user) {
    throw new AppError(404, "User account not found.", "USER_NOT_FOUND");
  }

  user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  user.refreshTokens = [];
  await user.save();
  await OtpToken.deleteOne({ _id: tokenDoc._id });

  await recordAudit({
    collegeId: user.collegeId ?? null,
    actorId: user._id,
    action: "PASSWORD_RESET",
    entityType: "User",
    entityId: user._id.toString(),
    ipAddress: req.ip,
  });

  clearRefreshCookie(res);
  res.status(200).json({
    message: "Password reset successful. Please log in with your new password.",
  });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
  }
  const input = ChangePasswordSchema.parse(req.body);
  const user = await User.findById(req.user.userId);
  if (!user) {
    throw new AppError(404, "User account not found.", "USER_NOT_FOUND");
  }

  const matches = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError(400, "Current password is incorrect.", "INVALID_PASSWORD");
  }

  user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
  user.refreshTokens = [];
  await user.save();

  await recordAudit({
    collegeId: user.collegeId ?? null,
    actorId: user._id,
    action: "PASSWORD_CHANGED",
    entityType: "User",
    entityId: user._id.toString(),
    ipAddress: req.ip,
  });

  clearRefreshCookie(res);
  res.status(200).json({
    message: "Password updated successfully.",
  });
}
