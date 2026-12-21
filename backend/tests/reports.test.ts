import bcrypt from "bcryptjs";
import type { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Application } from "../src/models/Application.js";
import { Candidate } from "../src/models/Candidate.js";
import { College, type ICollege } from "../src/models/College.js";
import { Company } from "../src/models/Company.js";
import { Job } from "../src/models/Job.js";
import { Offer } from "../src/models/Offer.js";
import { User } from "../src/models/User.js";
import { startTestDatabase, stopTestDatabase } from "./helpers/testDb.js";

describe("Phase 5: Dashboard Analytics & Reports/CSV Exports", () => {
  let mongoServer: MongoMemoryServer;
  let college: ICollege;
  let adminToken: string;

  const app = createApp();

  beforeAll(async () => {
    mongoServer = await startTestDatabase();
  });

  afterAll(async () => {
    await stopTestDatabase(mongoServer);
  });

  beforeEach(async () => {
    await Promise.all([
      College.deleteMany({}),
      User.deleteMany({}),
      Company.deleteMany({}),
      Candidate.deleteMany({}),
      Job.deleteMany({}),
      Application.deleteMany({}),
      Offer.deleteMany({}),
    ]);

    college = await College.create({
      name: "Alpha Institute",
      code: "ALPHA",
      status: "ACTIVE",
    });

    const passwordHash = await bcrypt.hash("Password123!", 10);
    const admin = await User.create({
      name: "Admin A",
      email: "admin@alpha.edu",
      passwordHash,
      role: "COLLEGE_ADMIN",
      collegeId: college._id,
      isEmailVerified: true,
      isActive: true,
    });

    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@alpha.edu", password: "Password123!" });
    adminToken = loginRes.body.accessToken as string;

    const company = await Company.create({
      collegeId: college._id,
      companyCode: "COMP1",
      name: "NovaTech",
      isActive: true,
    });

    const [c1, c2] = await Candidate.create([
      {
        collegeId: college._id,
        candidateCode: "C1",
        fullName: "=FormulaAttack",
        email: "c1@alpha.edu",
        mobile: "9000000001",
        qualification: "B.Tech",
        branch: "CSE",
        passingYear: 2026,
        verificationStatus: "VERIFIED",
        placementStatus: "PLACED",
        primaryTechnology: "TypeScript",
      },
      {
        collegeId: college._id,
        candidateCode: "C2",
        fullName: "Normal Student",
        email: "c2@alpha.edu",
        mobile: "9000000002",
        qualification: "B.Tech",
        branch: "ECE",
        passingYear: 2026,
        verificationStatus: "PENDING",
        placementStatus: "NOT_PLACED",
        primaryTechnology: "Python",
      },
    ]);

    const job = await Job.create({
      collegeId: college._id,
      jobCode: "JOB1",
      companyId: company._id,
      createdBy: admin._id,
      title: "Platform Engineer",
      location: "Remote",
      openings: 3,
      applicationDeadline: new Date(Date.now() + 10 * 86400_000),
      status: "PUBLISHED",
    });

    const app1 = await Application.create({
      collegeId: college._id,
      applicationCode: "APP1",
      jobId: job._id,
      candidateId: c1!._id,
      companyId: company._id,
      status: "PLACED",
      eligibilitySnapshot: { eligible: true, reasons: [], passed: [], matchedSkills: [], missingMandatorySkills: [], score: 100, evaluatedAt: new Date().toISOString() },
    });

    await Offer.create({
      collegeId: college._id,
      offerCode: "OFR1",
      applicationId: app1._id,
      jobId: job._id,
      companyId: company._id,
      candidateId: c1!._id,
      roleTitle: "Platform Engineer",
      ctc: 18,
      status: "ACCEPTED",
      joiningStatus: "JOINED",
      issuedBy: admin._id,
    });
  });

  it("returns dashboard KPI summary, branch/company breakdowns, and stage funnel", async () => {
    const res = await request(app)
      .get("/api/v1/reports/dashboard")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.summary.totalCandidates).toBe(2);
    expect(res.body.summary.verifiedCandidates).toBe(1);
    expect(res.body.summary.placedCandidates).toBe(1);
    expect(res.body.summary.placementRate).toBe(50);
    expect(res.body.summary.highestCtc).toBe(18);
    expect(res.body.summary.averageCtc).toBe(18);
    expect(res.body.summary.medianCtc).toBe(18);
    expect(res.body.branchBreakdown).toHaveLength(2);
    expect(res.body.companyBreakdown[0].companyName).toBe("NovaTech");
  });

  it("lists all 10 reports and exports CSV with formula-injection neutralization", async () => {
    const catalog = await request(app)
      .get("/api/v1/reports")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(catalog.status).toBe(200);
    expect(catalog.body.reports).toHaveLength(10);

    const jsonReport = await request(app)
      .get("/api/v1/reports/TECHNOLOGY_CANDIDATES?format=json")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(jsonReport.status).toBe(200);
    expect(jsonReport.body.rows).toHaveLength(2);

    const csvReport = await request(app)
      .get("/api/v1/reports/TECHNOLOGY_CANDIDATES?format=csv")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(csvReport.status).toBe(200);
    expect(csvReport.headers["content-type"]).toContain("text/csv");
    expect(csvReport.text).toContain("'=FormulaAttack");
    expect(csvReport.text).toContain("Normal Student");
  });
});
