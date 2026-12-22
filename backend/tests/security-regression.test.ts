import bcrypt from "bcryptjs";
import type { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Candidate } from "../src/models/Candidate.js";
import { College, type ICollege } from "../src/models/College.js";
import { Company } from "../src/models/Company.js";
import { InterviewRound } from "../src/models/InterviewRound.js";
import { Application } from "../src/models/Application.js";
import { Job } from "../src/models/Job.js";
import { Skill } from "../src/models/Skill.js";
import { User } from "../src/models/User.js";
import { startTestDatabase, stopTestDatabase } from "./helpers/testDb.js";

describe("Security Regression Suite", () => {
  let mongoServer: MongoMemoryServer;
  let college: ICollege;
  let studentAToken: string;
  let studentACandId: string;
  let studentBCandId: string;
  let skillId: string;
  let jobId: string;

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
      Candidate.deleteMany({}),
      Company.deleteMany({}),
      Skill.deleteMany({}),
      Job.deleteMany({}),
      Application.deleteMany({}),
      InterviewRound.deleteMany({}),
    ]);

    college = await College.create({
      name: "Alpha Institute",
      code: "ALPHA",
      status: "ACTIVE",
    });

    const passwordHash = await bcrypt.hash("Password123!", 10);
    const [officer, userA, userB] = await User.create([
      {
        name: "Officer A",
        email: "officer@alpha.edu",
        passwordHash,
        role: "PLACEMENT_OFFICER",
        collegeId: college._id,
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: "Student A",
        email: "studenta@alpha.edu",
        passwordHash,
        role: "STUDENT",
        collegeId: college._id,
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: "Student B",
        email: "studentb@alpha.edu",
        passwordHash,
        role: "STUDENT",
        collegeId: college._id,
        isEmailVerified: true,
        isActive: true,
      },
    ]);

    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "studenta@alpha.edu", password: "Password123!" });
    studentAToken = loginRes.body.accessToken as string;

    const skill = await Skill.create({
      collegeId: college._id,
      name: "TypeScript",
      normalizedName: "typescript",
    });
    skillId = skill._id.toString();

    const [candA, candB] = await Candidate.create([
      {
        collegeId: college._id,
        userId: userA!._id,
        candidateCode: "CAND-A",
        fullName: "Student A",
        email: "studenta@alpha.edu",
        mobile: "9000000011",
        qualification: "B.Tech",
        branch: "CSE",
        passingYear: 2026,
        cgpa: 8.5,
        verificationStatus: "VERIFIED",
      },
      {
        collegeId: college._id,
        userId: userB!._id,
        candidateCode: "CAND-B",
        fullName: "Student B",
        email: "studentb@alpha.edu",
        mobile: "9000000012",
        qualification: "B.Tech",
        branch: "CSE",
        passingYear: 2026,
        cgpa: 8.8,
        verificationStatus: "VERIFIED",
      },
    ]);
    studentACandId = candA!._id.toString();
    studentBCandId = candB!._id.toString();

    const company = await Company.create({
      collegeId: college._id,
      companyCode: "CMP1",
      name: "Acme Corp",
      isActive: true,
    });

    const job = await Job.create({
      collegeId: college._id,
      jobCode: "JOB1",
      companyId: company._id,
      createdBy: officer!._id,
      title: "SDE",
      location: "Remote",
      openings: 2,
      applicationDeadline: new Date(Date.now() + 86400_000 * 7),
      status: "PUBLISHED",
    });
    jobId = job._id.toString();

    const appB = await Application.create({
      collegeId: college._id,
      applicationCode: "APP-B",
      jobId: job._id,
      candidateId: candB!._id,
      companyId: company._id,
      status: "INTERVIEWING",
      eligibilitySnapshot: {
        eligible: true,
        reasons: [],
        passed: [],
        matchedSkills: [],
        missingMandatorySkills: [],
        score: 100,
        evaluatedAt: new Date().toISOString(),
      },
    });

    await InterviewRound.create({
      collegeId: college._id,
      applicationId: appB._id,
      jobId: job._id,
      candidateId: candB!._id,
      roundNumber: 1,
      roundType: "TECHNICAL",
      scheduledAt: new Date(Date.now() + 86400_000),
      mode: "ONLINE",
      meetingOrLocation: "https://secret-meet.example.com",
      result: "PENDING",
    });
  });

  it("(a) blocks privileged role self-registration on /auth/register", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Attacker",
      email: "attacker@alpha.edu",
      password: "Password123!",
      role: "COLLEGE_ADMIN",
      collegeCode: "ALPHA",
    });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe("FORBIDDEN_ROLE");

    const created = await User.findOne({ email: "attacker@alpha.edu" }).lean();
    expect(created).toBeNull();
  });

  it("(b) prevents Student A from mutating Student B's skills (IDOR)", async () => {
    const otherSkillRes = await request(app)
      .post(`/api/v1/candidates/${studentBCandId}/skills`)
      .set("Authorization", `Bearer ${studentAToken}`)
      .send({ skillId, proficiencyLevel: "ADVANCED" });
    expect(otherSkillRes.status).toBe(403);

    const ownSkillRes = await request(app)
      .post(`/api/v1/candidates/${studentACandId}/skills`)
      .set("Authorization", `Bearer ${studentAToken}`)
      .send({ skillId, proficiencyLevel: "ADVANCED" });
    expect(ownSkillRes.status).toBe(201);
  });

  it("(c) prevents Student A from reading Student B's interviews or eligibility", async () => {
    const interviewsRes = await request(app)
      .get(`/api/v1/interviews?candidateId=${studentBCandId}`)
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(interviewsRes.status).toBe(200);
    expect(interviewsRes.body.items).toHaveLength(0);

    const eligRes = await request(app)
      .get(`/api/v1/jobs/${jobId}/eligibility/${studentBCandId}`)
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(eligRes.status).toBe(403);
  });

  it("(d) rejects forged Origin header on /auth/refresh and /auth/logout", async () => {
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/login").send({
      email: "studenta@alpha.edu",
      password: "Password123!",
    });

    const forgedRefresh = await agent
      .post("/api/v1/auth/refresh")
      .set("Origin", "https://evil.example.com");
    expect(forgedRefresh.status).toBe(403);
    expect(forgedRefresh.body.error).toBe("CSRF_ORIGIN_INVALID");

    const forgedLogout = await agent
      .post("/api/v1/auth/logout")
      .set("Origin", "https://evil.example.com");
    expect(forgedLogout.status).toBe(403);
  });

  it("(e) safely escapes ReDoS regex metacharacters and rejects unsafe query keys", async () => {
    const evilRegex = encodeURIComponent("((((a+)+");
    const candSearch = await request(app)
      .get(`/api/v1/candidates?search=${evilRegex}`)
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(candSearch.status).toBe(200);

    const jobSearch = await request(app)
      .get(`/api/v1/jobs?keyword=${evilRegex}`)
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(jobSearch.status).toBe(200);

    const unsafeQuery = await request(app)
      .get("/api/v1/jobs?title[$ne]=foo")
      .set("Authorization", `Bearer ${studentAToken}`);
    expect(unsafeQuery.status).toBe(400);
    expect(unsafeQuery.body.error).toBe("INVALID_QUERY");
  });
});
