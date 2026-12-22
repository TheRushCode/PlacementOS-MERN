import { env } from "../config/env.js";
import type { OtpPurpose } from "../models/OtpToken.js";

export interface SendOtpEmailParams {
  to: string;
  name: string;
  otp: string;
  purpose: OtpPurpose;
}

export interface SentEmailRecord {
  to: string;
  subject: string;
  otp: string;
  purpose: OtpPurpose;
  sentAt: Date;
}

// Test-only in-memory outbox so integration tests can verify OTP delivery without live Brevo keys.
const testOutbox: SentEmailRecord[] = [];

export function getTestEmailOutbox(): readonly SentEmailRecord[] {
  return testOutbox;
}

export function clearTestEmailOutbox(): void {
  testOutbox.length = 0;
}

export async function sendOtpEmail({
  to,
  name,
  otp,
  purpose,
}: SendOtpEmailParams): Promise<void> {
  const subject =
    purpose === "EMAIL_VERIFICATION"
      ? "Verify your PlacementOS account"
      : "Reset your PlacementOS password";

  const htmlContent = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto;">
      <h2>${subject}</h2>
      <p>Hello ${name},</p>
      <p>Use the following 6-digit verification code (valid for 10 minutes):</p>
      <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; padding: 12px 0;">
        ${otp}
      </div>
      <p>If you did not request this, you can safely ignore this email.</p>
    </div>
  `;

  if (!env.BREVO_API_KEY || env.NODE_ENV === "test") {
    if (env.NODE_ENV === "test") {
      testOutbox.push({ to, subject, otp, purpose, sentAt: new Date() });
    } else {
      console.info(
        `[Brevo Dev Mock] To: ${to} | Purpose: ${purpose} | OTP: ${otp}`
      );
    }
    return;
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/json",
      "api-key": env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: {
        email: env.BREVO_SENDER_EMAIL,
        name: env.BREVO_SENDER_NAME,
      },
      to: [{ email: to, name }],
      subject,
      htmlContent,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Brevo email delivery failed (${response.status}): ${body}`);
  }
}

export interface SendNotificationEmailParams {
  to: string;
  name: string;
  subject: string;
  message: string;
}

export async function sendNotificationEmail({
  to,
  name,
  subject,
  message,
}: SendNotificationEmailParams): Promise<void> {
  if (!env.BREVO_API_KEY || env.NODE_ENV === "test") {
    if (env.NODE_ENV !== "test") {
      console.info(`[Brevo Notification Mock] To: ${to} | ${subject}: ${message}`);
    }
    return;
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      "Content-Type": "application/json",
      "api-key": env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: {
        email: env.BREVO_SENDER_EMAIL,
        name: env.BREVO_SENDER_NAME,
      },
      to: [{ email: to, name }],
      subject,
      htmlContent: `<div style="font-family: Inter, Arial, sans-serif;"><h3>${subject}</h3><p>Hello ${name},</p><p>${message}</p></div>`,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Brevo email delivery failed (${response.status}): ${body}`);
  }
}
