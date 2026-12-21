import bcrypt from "bcryptjs";
import express from "express";
import type { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { startTestDatabase, stopTestDatabase } from "./helpers/testDb.js";
import {
  requireAuth,
  requireRoles,
  requireTenant,
} from "../src/middleware/auth.middleware.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { College, type ICollege } from "../src/models/College.js";
import { OtpToken } from "../src/models/OtpToken.js";
import { User } from "../src/models/User.js";
import {
  clearTestEmailOutbox,
  getTestEmailOutbox,
} from "../src/services/email.service.js";

describe("Phase 2: Auth, RBAC, Brevo OTP & Multi-Tenancy", () => {
  let mongoServer: MongoMemoryServer;
  let collegeA: ICollege;
  let collegeB: ICollege;

  const testRouter = express.Router();
  testRouter.get(
    "/colleges/:collegeId/admin-only",
    requireAuth,
    requireRoles("COLLEGE_ADMIN", "SUPER_ADMIN"),
    requireTenant,
    (req, res) => {
      res.status(200).json({
        ok: true,
        tenantId: req.tenantId,
        role: req.user?.role,
      });
    }
  );
  const app = createApp((instance) => {
    instance.use("/api/v1/test-rbac", testRouter);
  });

  beforeAll(async () => {
    mongoServer = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase(mongoServer);
  });

  beforeEach(async () => {
    clearTestEmailOutbox();
    await Promise.all([
      College.deleteMany({}),
      User.deleteMany({}),
      OtpToken.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);

    collegeA = await College.create({
      name: "Alpha Institute of Technology",
      code: "ALPHA",
      domain: "alpha.edu",
      status: "ACTIVE",
    });

    collegeB = await College.create({
      name: "Beta Engineering College",
      code: "BETA",
      domain: "beta.edu",
      status: "ACTIVE",
    });
  });

  it("registers a student, blocks login until OTP verified, then verifies and logs in", async () => {
    const regRes = await request(app).post("/api/v1/auth/register").send({
      name: "Aarav Sharma",
      email: "aarav@alpha.edu",
      password: "Password123!",
      role: "STUDENT",
      collegeCode: "ALPHA",
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.email).toBe("aarav@alpha.edu");
    expect(regRes.body.user.isEmailVerified).toBe(false);
    expect(regRes.body.user.collegeId).toBe(collegeA._id.toString());

    const outbox = getTestEmailOutbox();
    expect(outbox).toHaveLength(1);
    const otp = outbox[0]?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    // Login before verification must fail
    const preVerifyLogin = await request(app).post("/api/v1/auth/login").send({
      email: "aarav@alpha.edu",
      password: "Password123!",
    });
    expect(preVerifyLogin.status).toBe(403);
    expect(preVerifyLogin.body.error).toBe("EMAIL_NOT_VERIFIED");

    // Wrong OTP must fail
    const badOtp = await request(app).post("/api/v1/auth/verify-otp").send({
      email: "aarav@alpha.edu",
      otp: "000000",
      purpose: "EMAIL_VERIFICATION",
    });
    expect(badOtp.status).toBe(400);

    // Correct OTP succeeds
    const verifyRes = await request(app).post("/api/v1/auth/verify-otp").send({
      email: "aarav@alpha.edu",
      otp,
      purpose: "EMAIL_VERIFICATION",
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verified).toBe(true);

    // Login succeeds and sets HTTP-only refresh cookie
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "aarav@alpha.edu",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    expect(typeof loginRes.body.accessToken).toBe("string");
    const cookies = loginRes.headers["set-cookie"];
    expect(cookies).toBeDefined();
    expect(cookies?.[0]).toContain("placementos_refresh_token=");
    expect(cookies?.[0]).toContain("HttpOnly");

    // GET /me returns user & college
    const meRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${loginRes.body.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe("aarav@alpha.edu");
    expect(meRes.body.college.code).toBe("ALPHA");
  });

  it("blocks SUPER_ADMIN self-registration and duplicate emails", async () => {
    const superRes = await request(app).post("/api/v1/auth/register").send({
      name: "Rogue Admin",
      email: "rogue@alpha.edu",
      password: "Password123!",
      role: "SUPER_ADMIN",
    });
    expect(superRes.status).toBe(403);

    await request(app).post("/api/v1/auth/register").send({
      name: "First User",
      email: "dup@alpha.edu",
      password: "Password123!",
      role: "STUDENT",
      collegeId: collegeA._id.toString(),
    });

    const dupRes = await request(app).post("/api/v1/auth/register").send({
      name: "Second User",
      email: "dup@alpha.edu",
      password: "Password123!",
      role: "STUDENT",
      collegeId: collegeA._id.toString(),
    });
    expect(dupRes.status).toBe(409);
  });

  it("rotates refresh tokens and revokes old tokens on refresh and logout", async () => {
    const passwordHash = await bcrypt.hash("Password123!", 10);
    await User.create({
      name: "Priya Officer",
      email: "priya@alpha.edu",
      passwordHash,
      role: "PLACEMENT_OFFICER",
      collegeId: collegeA._id,
      isEmailVerified: true,
      isActive: true,
    });

    const agent = request.agent(app);
    const loginRes = await agent.post("/api/v1/auth/login").send({
      email: "priya@alpha.edu",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    const initialCookie = loginRes.headers["set-cookie"]?.[0] ?? "";

    // Refresh rotates cookie
    const refreshRes = await agent.post("/api/v1/auth/refresh");
    expect(refreshRes.status).toBe(200);
    expect(typeof refreshRes.body.accessToken).toBe("string");

    // Reusing the old cookie must be rejected
    const replayRes = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", initialCookie);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error).toBe("TOKEN_REVOKED");

    // Logout revokes current session
    const logoutRes = await agent.post("/api/v1/auth/logout");
    expect(logoutRes.status).toBe(204);

    const postLogoutRefresh = await agent.post("/api/v1/auth/refresh");
    expect(postLogoutRefresh.status).toBe(401);
  });

  it("supports forgot-password and reset-password via OTP", async () => {
    const passwordHash = await bcrypt.hash("OldPass123!", 10);
    await User.create({
      name: "Rohan Recruiter",
      email: "rohan@alpha.edu",
      passwordHash,
      role: "RECRUITER",
      collegeId: collegeA._id,
      isEmailVerified: true,
      isActive: true,
    });

    const forgotRes = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "rohan@alpha.edu" });
    expect(forgotRes.status).toBe(200);

    const otp = getTestEmailOutbox()[0]?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    const resetRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({
        email: "rohan@alpha.edu",
        otp,
        newPassword: "NewPassword456!",
      });
    expect(resetRes.status).toBe(200);

    const oldLogin = await request(app).post("/api/v1/auth/login").send({
      email: "rohan@alpha.edu",
      password: "OldPass123!",
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post("/api/v1/auth/login").send({
      email: "rohan@alpha.edu",
      password: "NewPassword456!",
    });
    expect(newLogin.status).toBe(200);
  });

  it("enforces RBAC and strict cross-tenant collegeId isolation", async () => {
    const passwordHash = await bcrypt.hash("Password123!", 10);
    await User.create([
      {
        name: "Student A",
        email: "student@alpha.edu",
        passwordHash,
        role: "STUDENT",
        collegeId: collegeA._id,
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: "Admin A",
        email: "admin@alpha.edu",
        passwordHash,
        role: "COLLEGE_ADMIN",
        collegeId: collegeA._id,
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: "Super Admin",
        email: "super@placementos.app",
        passwordHash,
        role: "SUPER_ADMIN",
        collegeId: null,
        isEmailVerified: true,
        isActive: true,
      },
    ]);

    const studentLogin = await request(app).post("/api/v1/auth/login").send({
      email: "student@alpha.edu",
      password: "Password123!",
    });
    const adminALogin = await request(app).post("/api/v1/auth/login").send({
      email: "admin@alpha.edu",
      password: "Password123!",
    });
    const superLogin = await request(app).post("/api/v1/auth/login").send({
      email: "super@placementos.app",
      password: "Password123!",
    });

    // RBAC denial: STUDENT cannot access COLLEGE_ADMIN route
    const rbacDenied = await request(app)
      .get(`/api/v1/test-rbac/colleges/${collegeA._id.toString()}/admin-only`)
      .set("Authorization", `Bearer ${studentLogin.body.accessToken}`);
    expect(rbacDenied.status).toBe(403);
    expect(rbacDenied.body.error).toBe("FORBIDDEN");

    // Same-tenant COLLEGE_ADMIN succeeds
    const sameTenant = await request(app)
      .get(`/api/v1/test-rbac/colleges/${collegeA._id.toString()}/admin-only`)
      .set("Authorization", `Bearer ${adminALogin.body.accessToken}`);
    expect(sameTenant.status).toBe(200);
    expect(sameTenant.body.tenantId).toBe(collegeA._id.toString());

    // Cross-tenant COLLEGE_ADMIN (College A admin accessing College B) is blocked
    const crossTenant = await request(app)
      .get(`/api/v1/test-rbac/colleges/${collegeB._id.toString()}/admin-only`)
      .set("Authorization", `Bearer ${adminALogin.body.accessToken}`);
    expect(crossTenant.status).toBe(403);
    expect(crossTenant.body.error).toBe("CROSS_TENANT_FORBIDDEN");

    // SUPER_ADMIN can access College B tenant scope
    const superAccess = await request(app)
      .get(`/api/v1/test-rbac/colleges/${collegeB._id.toString()}/admin-only`)
      .set("Authorization", `Bearer ${superLogin.body.accessToken}`);
    expect(superAccess.status).toBe(200);
    expect(superAccess.body.tenantId).toBe(collegeB._id.toString());
  });
});
