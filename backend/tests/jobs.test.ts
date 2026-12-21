import bcrypt from "bcryptjs";
import type { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Candidate } from "../src/models/Candidate.js";
import { College, type ICollege } from "../src/models/College.js";
import { Company } from "../src/models/Company.js";
import { Job } from "../src/models/Job.js";
import { Skill } from "../src/models/Skill.js";
import { User } from "../src/models/User.js";
import { startTestDatabase, stopTestDatabase } from "./helpers/testDb.js";

describe("Phase 4: Jobs & Eligibility APIs", () => {
  let mongoServer: MongoMemoryServer;
  let collegeA: ICollege;
  let collegeB: ICollege;
  let adminAToken: string;
  let studentAToken: string;
  let adminBToken: string;
  let activeCompanyId: string;
  let skillId: string;
  let eligibleCandidateId: string;
  let ineligibleCandidateId: string;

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
      Skill.deleteMany({}),
      Candidate.deleteMany({}),
      Job.deleteMany({}),
    ]);

    collegeA = await College.create({
      name: "Alpha Institute",
      code: "ALPHA",
      status: "ACTIVE",
    });
    collegeB = await College.create({
      name: "Beta University",
      code: "BETA",
      status: "ACTIVE",
    });

    const passwordHash = await bcrypt.hash("Password123!", 10);
    const [, , studentUser] = await User.create([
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
        name: "Admin B",
        email: "admin@beta.edu",
        passwordHash,
        role: "COLLEGE_ADMIN",
        collegeId: collegeB._id,
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: "Meera Student",
        email: "meera@alpha.edu",
        passwordHash,
        role: "STUDENT",
        collegeId: collegeA._id,
        isEmailVerified: true,
        isActive: true,
      },
    ]);

    const login = async (email: string) => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password: "Password123!" });
      return res.body.accessToken as string;
    };

    [adminAToken, adminBToken, studentAToken] = await Promise.all([
      login("admin@alpha.edu"),
      login("admin@beta.edu"),
      login("meera@alpha.edu"),
    ]);

    const company = await Company.create({
      collegeId: collegeA._id,
      companyCode: "ACME01",
      name: "Acme Corp",
      isActive: true,
    });
    activeCompanyId = company._id.toString();

    const skill = await Skill.create({
      collegeId: collegeA._id,
      name: "Node.js",
      normalizedName: "node.js",
      category: "Backend",
    });
    skillId = skill._id.toString();

    const eligibleCand = await Candidate.create({
      collegeId: collegeA._id,
      userId: studentUser?._id,
      candidateCode: "CAND-001",
      fullName: "Meera Student",
      email: "meera@alpha.edu",
      mobile: "9900112233",
      qualification: "B.Tech CSE",
      branch: "CSE",
      passingYear: 2026,
      cgpa: 8.8,
      tenthPercentage: 90,
      twelfthPercentage: 88,
      backlogCount: 0,
      historyBacklogCount: 0,
      verificationStatus: "VERIFIED",
      skills: [
        {
          skillId: skill._id,
          proficiencyLevel: "ADVANCED",
          yearsExperience: 1,
          isPrimary: true,
          verified: true,
        },
      ],
    });
    eligibleCandidateId = eligibleCand._id.toString();

    const ineligibleCand = await Candidate.create({
      collegeId: collegeA._id,
      candidateCode: "CAND-002",
      fullName: "Rohan LowCgpa",
      email: "rohan@alpha.edu",
      mobile: "9900112234",
      qualification: "B.Tech CSE",
      branch: "CSE",
      passingYear: 2026,
      cgpa: 6.1,
      backlogCount: 2,
      verificationStatus: "VERIFIED",
    });
    ineligibleCandidateId = ineligibleCand._id.toString();
  });

  it("creates draft job, edits skills, blocks publishing for inactive company, publishes, and evaluates eligibility", async () => {
    const futureDeadline = new Date(Date.now() + 14 * 86400_000).toISOString();

    const createRes = await request(app)
      .post("/api/v1/jobs")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        title: "Backend Engineer",
        companyId: activeCompanyId,
        location: "Bengaluru",
        ctcMin: 10,
        ctcMax: 14,
        openings: 5,
        applicationDeadline: futureDeadline,
        eligibilityCriteria: {
          minCgpa: 7.5,
          maxActiveBacklogs: 0,
          allowedBranches: ["CSE"],
          allowedGraduationYears: [2026],
          requireVerifiedProfile: true,
        },
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.job.status).toBe("DRAFT");
    const jobId = createRes.body.job._id as string;

    // Add mandatory skill
    const skillsRes = await request(app)
      .patch(`/api/v1/jobs/${jobId}/skills`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        requiredSkills: [
          { skillId, mandatory: true, minProficiency: "INTERMEDIATE" },
        ],
      });
    expect(skillsRes.status).toBe(200);
    expect(skillsRes.body.job.requiredSkills).toHaveLength(1);

    // STUDENT cannot see DRAFT jobs in list
    const studentDraftList = await request(app)
      .get("/api/v1/jobs")
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(studentDraftList.status).toBe(200);
    expect(studentDraftList.body.items).toHaveLength(0);

    // Deactivate company -> publish must fail
    await Company.findByIdAndUpdate(activeCompanyId, { isActive: false });
    const blockedPublish = await request(app)
      .post(`/api/v1/jobs/${jobId}/publish`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(blockedPublish.status).toBe(400);
    expect(blockedPublish.body.error).toBe("COMPANY_INACTIVE");

    // Reactivate company -> publish succeeds
    await Company.findByIdAndUpdate(activeCompanyId, { isActive: true });
    const publishRes = await request(app)
      .post(`/api/v1/jobs/${jobId}/publish`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.job.status).toBe("PUBLISHED");

    // Check eligibility for eligible candidate
    const eligPass = await request(app)
      .get(`/api/v1/jobs/${jobId}/eligibility/${eligibleCandidateId}`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(eligPass.status).toBe(200);
    expect(eligPass.body.eligible).toBe(true);

    // Check eligibility for ineligible candidate
    const eligFail = await request(app)
      .get(`/api/v1/jobs/${jobId}/eligibility/${ineligibleCandidateId}`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(eligFail.status).toBe(200);
    expect(eligFail.body.eligible).toBe(false);
    expect(eligFail.body.reasons.length).toBeGreaterThanOrEqual(2);

    // Staff eligible-candidates endpoint returns only eligibleCandidateId
    const eligList = await request(app)
      .get(`/api/v1/jobs/${jobId}/eligible-candidates`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(eligList.status).toBe(200);
    expect(eligList.body.eligibleCount).toBe(1);

    // Student /eligible-for-me endpoint
    const forMe = await request(app)
      .get("/api/v1/jobs/eligible-for-me")
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(forMe.status).toBe(200);
    expect(forMe.body.items).toHaveLength(1);
    expect(forMe.body.items[0].eligibility.eligible).toBe(true);

    // Close & Archive lifecycle + lock edits
    const closeRes = await request(app)
      .post(`/api/v1/jobs/${jobId}/close`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.job.status).toBe("CLOSED");

    const lockedEdit = await request(app)
      .patch(`/api/v1/jobs/${jobId}`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ title: "Should Fail" });
    expect(lockedEdit.status).toBe(409);

    const archiveRes = await request(app)
      .post(`/api/v1/jobs/${jobId}/archive`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.job.status).toBe("ARCHIVED");

    // Cross-tenant isolation: Admin B cannot view College A job
    const crossTenant = await request(app)
      .get(`/api/v1/jobs/${jobId}`)
      .set("Authorization", `Bearer ${adminBToken}`);
    expect(crossTenant.status).toBe(404);
  });
});
