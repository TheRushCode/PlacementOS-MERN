import bcrypt from "bcryptjs";
import type { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { AuditLog } from "../src/models/AuditLog.js";
import { Candidate } from "../src/models/Candidate.js";
import { College, type ICollege } from "../src/models/College.js";
import { Company } from "../src/models/Company.js";
import { Qualification } from "../src/models/Qualification.js";
import { Skill } from "../src/models/Skill.js";
import { User } from "../src/models/User.js";
import { startTestDatabase, stopTestDatabase } from "./helpers/testDb.js";

describe("Phase 3: Core Entities (Colleges, Candidates, Skills, Qualifications, Companies)", () => {
  let mongoServer: MongoMemoryServer;
  let collegeA: ICollege;
  let collegeB: ICollege;
  let adminAToken: string;
  let officerAToken: string;
  let studentAToken: string;
  let adminBToken: string;
  let superAdminToken: string;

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
      Qualification.deleteMany({}),
      Skill.deleteMany({}),
      Candidate.deleteMany({}),
      Company.deleteMany({}),
      AuditLog.deleteMany({}),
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
    await User.create([
      {
        name: "Super Admin",
        email: "super@placementos.app",
        passwordHash,
        role: "SUPER_ADMIN",
        collegeId: null,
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
        name: "Officer A",
        email: "officer@alpha.edu",
        passwordHash,
        role: "PLACEMENT_OFFICER",
        collegeId: collegeA._id,
        isEmailVerified: true,
        isActive: true,
      },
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
        name: "Admin B",
        email: "admin@beta.edu",
        passwordHash,
        role: "COLLEGE_ADMIN",
        collegeId: collegeB._id,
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

    [superAdminToken, adminAToken, officerAToken, studentAToken, adminBToken] =
      await Promise.all([
        login("super@placementos.app"),
        login("admin@alpha.edu"),
        login("officer@alpha.edu"),
        login("student@alpha.edu"),
        login("admin@beta.edu"),
      ]);
  });

  it("manages colleges and academic setup with RBAC", async () => {
    const createRes = await request(app)
      .post("/api/v1/colleges")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({ name: "Gamma Tech", code: "GAMMA" });
    expect(createRes.status).toBe(201);
    expect(createRes.body.college.code).toBe("GAMMA");

    // Non-SUPER_ADMIN cannot create colleges
    const deniedRes = await request(app)
      .post("/api/v1/colleges")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ name: "Delta Tech", code: "DELTA" });
    expect(deniedRes.status).toBe(403);

    // COLLEGE_ADMIN updates own academics
    const acadRes = await request(app)
      .put(`/api/v1/colleges/${collegeA._id.toString()}/academics`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        departments: [{ name: "Computer Science", code: "CSE" }],
        courses: [{ name: "B.Tech", code: "BTECH", durationYears: 4 }],
        batches: [{ label: "2026 Batch", passingYear: 2026, isActive: true }],
      });
    expect(acadRes.status).toBe(200);
    expect(acadRes.body.college.departments).toHaveLength(1);
    expect(acadRes.body.college.batches[0].passingYear).toBe(2026);
  });

  it("supports Qualification & Skill catalog CRUD with duplicate protection", async () => {
    const qualRes = await request(app)
      .post("/api/v1/qualifications")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ name: "B.Tech CSE", code: "BTECH_CSE", level: "UNDERGRADUATE" });
    expect(qualRes.status).toBe(201);

    const dupQual = await request(app)
      .post("/api/v1/qualifications")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ name: "B.Tech CSE", code: "BTECH_CSE", level: "UNDERGRADUATE" });
    expect(dupQual.status).toBe(409);

    const skillRes = await request(app)
      .post("/api/v1/skills")
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({ name: "TypeScript", category: "Programming" });
    expect(skillRes.status).toBe(201);

    const listSkills = await request(app)
      .get("/api/v1/skills?search=Type")
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(listSkills.status).toBe(200);
    expect(listSkills.body.items).toHaveLength(1);
  });

  it("supports candidate lifecycle, skills, verification, bulk import, and audit history", async () => {
    const skillRes = await request(app)
      .post("/api/v1/skills")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ name: "React", category: "Frontend" });
    const skillId = skillRes.body.skill._id as string;

    const candRes = await request(app)
      .post("/api/v1/candidates")
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({
        fullName: "Meera Nair",
        email: "meera@alpha.edu",
        mobile: "9876543210",
        qualification: "B.Tech CSE",
        branch: "CSE",
        passingYear: 2026,
        cgpa: 8.9,
        percentage: 86.5,
        backlogCount: 0,
        primaryTechnology: "TypeScript",
      });
    expect(candRes.status).toBe(201);
    const candidateId = candRes.body.candidate._id as string;

    // Add skill
    const addSkill = await request(app)
      .post(`/api/v1/candidates/${candidateId}/skills`)
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({ skillId, proficiencyLevel: "ADVANCED", yearsExperience: 1, isPrimary: true });
    expect(addSkill.status).toBe(201);

    // Duplicate skill returns 409
    const dupSkill = await request(app)
      .post(`/api/v1/candidates/${candidateId}/skills`)
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({ skillId, proficiencyLevel: "BASIC" });
    expect(dupSkill.status).toBe(409);

    // STUDENT cannot verify candidate
    const studentVerify = await request(app)
      .put(`/api/v1/candidates/${candidateId}/verify`)
      .set("Authorization", `Bearer ${studentAToken}`)
      .send({ verificationStatus: "VERIFIED" });
    expect(studentVerify.status).toBe(403);

    // OFFICER verifies candidate
    const verifyRes = await request(app)
      .put(`/api/v1/candidates/${candidateId}/verify`)
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({ verificationStatus: "VERIFIED", remarks: "Transcripts checked" });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.candidate.verificationStatus).toBe("VERIFIED");

    // Bulk import with 1 valid and 1 invalid row
    const bulkRes = await request(app)
      .post("/api/v1/candidates/bulk-import")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        candidates: [
          {
            fullName: "Kabir Verma",
            email: "kabir@alpha.edu",
            mobile: "9876543211",
            qualification: "B.Tech IT",
            branch: "IT",
            passingYear: 2026,
            cgpa: 8.2,
          },
          {
            fullName: "Bad Row",
            email: "not-an-email",
            mobile: "12",
            qualification: "B.Tech",
            passingYear: 2026,
          },
        ],
      });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.createdCount).toBe(1);
    expect(bulkRes.body.skippedCount).toBe(1);

    // Audit history contains creation, skill addition, and verification
    const auditRes = await request(app)
      .get(`/api/v1/candidates/${candidateId}/audit-history`)
      .set("Authorization", `Bearer ${adminAToken}`);
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.total).toBeGreaterThanOrEqual(3);
  });

  it("manages companies, HR contacts, deactivation, and cross-tenant isolation", async () => {
    const compRes = await request(app)
      .post("/api/v1/companies")
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        name: "Acme Cloud Corp",
        industry: "SaaS",
        location: "Bengaluru",
        tier: "DREAM",
      });
    expect(compRes.status).toBe(201);
    const companyId = compRes.body.company._id as string;

    // Add HR contacts and promote second to primary
    const hr1 = await request(app)
      .post(`/api/v1/companies/${companyId}/hr-contacts`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        name: "Sonia HR",
        email: "sonia@acme.io",
        phone: "9988776655",
        isPrimary: true,
      });
    expect(hr1.status).toBe(201);

    const hr2 = await request(app)
      .post(`/api/v1/companies/${companyId}/hr-contacts`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({
        name: "Vikram Lead",
        email: "vikram@acme.io",
        phone: "9988776656",
        isPrimary: true,
      });
    expect(hr2.status).toBe(201);
    expect(hr2.body.hrContacts.filter((c: { isPrimary: boolean }) => c.isPrimary)).toHaveLength(1);

    // STUDENT cannot deactivate company
    const studentDeact = await request(app)
      .put(`/api/v1/companies/${companyId}/status`)
      .set("Authorization", `Bearer ${studentAToken}`)
      .send({ isActive: false });
    expect(studentDeact.status).toBe(403);

    // Admin deactivates company
    const deactRes = await request(app)
      .put(`/api/v1/companies/${companyId}/status`)
      .set("Authorization", `Bearer ${adminAToken}`)
      .send({ isActive: false });
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.company.isActive).toBe(false);

    // Cross-tenant isolation: Admin B cannot access College A's company
    const crossTenantGet = await request(app)
      .get(`/api/v1/companies/${companyId}`)
      .set("Authorization", `Bearer ${adminBToken}`);
    expect(crossTenantGet.status).toBe(404);
  });
});
