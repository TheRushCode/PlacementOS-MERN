import bcrypt from "bcryptjs";
import type { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Application } from "../src/models/Application.js";
import { Candidate } from "../src/models/Candidate.js";
import { College, type ICollege } from "../src/models/College.js";
import { Company } from "../src/models/Company.js";
import { InterviewRound } from "../src/models/InterviewRound.js";
import { Job } from "../src/models/Job.js";
import { Notification } from "../src/models/Notification.js";
import { Offer } from "../src/models/Offer.js";
import { PlacementDrive } from "../src/models/PlacementDrive.js";
import { User } from "../src/models/User.js";
import { startTestDatabase, stopTestDatabase } from "./helpers/testDb.js";

describe("Phase 5: Complete Placement Lifecycle & Notifications", () => {
  let mongoServer: MongoMemoryServer;
  let collegeA: ICollege;
  let collegeB: ICollege;
  let officerAToken: string;
  let eligibleStudentToken: string;
  let ineligibleStudentToken: string;
  let adminBToken: string;
  let jobId: string;
  let driveId: string;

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
      PlacementDrive.deleteMany({}),
      Application.deleteMany({}),
      InterviewRound.deleteMany({}),
      Offer.deleteMany({}),
      Notification.deleteMany({}),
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
    const [officerUser, eligUser, ineligUser] = await User.create([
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
        name: "Meera Eligible",
        email: "meera@alpha.edu",
        passwordHash,
        role: "STUDENT",
        collegeId: collegeA._id,
        isEmailVerified: true,
        isActive: true,
      },
      {
        name: "Rohan Ineligible",
        email: "rohan@alpha.edu",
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

    [officerAToken, eligibleStudentToken, ineligibleStudentToken, adminBToken] =
      await Promise.all([
        login("officer@alpha.edu"),
        login("meera@alpha.edu"),
        login("rohan@alpha.edu"),
        login("admin@beta.edu"),
      ]);

    const company = await Company.create({
      collegeId: collegeA._id,
      companyCode: "ACME01",
      name: "Acme Systems",
      isActive: true,
    });

    await Candidate.create([
      {
        collegeId: collegeA._id,
        userId: eligUser?._id,
        candidateCode: "CAND-ELIG",
        fullName: "Meera Eligible",
        email: "meera@alpha.edu",
        mobile: "9900000001",
        qualification: "B.Tech CSE",
        branch: "CSE",
        passingYear: 2026,
        cgpa: 8.7,
        backlogCount: 0,
        verificationStatus: "VERIFIED",
      },
      {
        collegeId: collegeA._id,
        userId: ineligUser?._id,
        candidateCode: "CAND-INELIG",
        fullName: "Rohan Ineligible",
        email: "rohan@alpha.edu",
        mobile: "9900000002",
        qualification: "B.Tech CSE",
        branch: "CSE",
        passingYear: 2026,
        cgpa: 5.9,
        backlogCount: 2,
        verificationStatus: "VERIFIED",
      },
    ]);

    const job = await Job.create({
      collegeId: collegeA._id,
      jobCode: "JOB-SDE1",
      companyId: company._id,
      createdBy: officerUser!._id,
      title: "Software Engineer",
      location: "Bengaluru",
      ctcMin: 12,
      ctcMax: 15,
      openings: 4,
      applicationDeadline: new Date(Date.now() + 15 * 86400_000),
      status: "PUBLISHED",
      publishedAt: new Date(),
      eligibilityCriteria: {
        minCgpa: 7.5,
        maxActiveBacklogs: 0,
        allowedBranches: ["CSE"],
        allowedGraduationYears: [2026],
        requireVerifiedProfile: true,
      },
    });
    jobId = job._id.toString();

    const driveRes = await request(app)
      .post("/api/v1/drives")
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({
        title: "Acme Campus Drive 2026",
        jobId,
        driveType: "ON_CAMPUS",
        startDate: new Date(Date.now() + 2 * 86400_000).toISOString(),
        endDate: new Date(Date.now() + 3 * 86400_000).toISOString(),
        venueOrLink: "Main Auditorium",
      });
    expect(driveRes.status).toBe(201);
    driveId = driveRes.body.drive._id as string;
  });

  it("runs end-to-end placement lifecycle from apply guard through offer acceptance, joining, and notifications", async () => {
    // 1. Ineligible student is blocked from applying
    const blockedApply = await request(app)
      .post("/api/v1/applications")
      .set("Authorization", `Bearer ${ineligibleStudentToken}`)
      .send({ jobId, driveId });
    expect(blockedApply.status).toBe(400);
    expect(blockedApply.body.error).toBe("INELIGIBLE");
    expect(blockedApply.body.reasons.length).toBeGreaterThanOrEqual(2);

    // 2. Eligible student applies successfully
    const applyRes = await request(app)
      .post("/api/v1/applications")
      .set("Authorization", `Bearer ${eligibleStudentToken}`)
      .send({ jobId, driveId });
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.application.status).toBe("APPLIED");
    const applicationId = applyRes.body.application._id as string;

    // Duplicate application blocked with 409
    const dupApply = await request(app)
      .post("/api/v1/applications")
      .set("Authorization", `Bearer ${eligibleStudentToken}`)
      .send({ jobId, driveId });
    expect(dupApply.status).toBe(409);

    // 3. STUDENT cannot shortlist themselves
    const studentShortlist = await request(app)
      .patch(`/api/v1/applications/${applicationId}/status`)
      .set("Authorization", `Bearer ${eligibleStudentToken}`)
      .send({ status: "SHORTLISTED" });
    expect(studentShortlist.status).toBe(403);

    // 4. Officer shortlists candidate
    const shortlistRes = await request(app)
      .patch(`/api/v1/applications/${applicationId}/status`)
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({ status: "SHORTLISTED", remarks: "Strong resume" });
    expect(shortlistRes.status).toBe(200);
    expect(shortlistRes.body.application.status).toBe("SHORTLISTED");

    // 5. Schedule and pass interview
    const interviewRes = await request(app)
      .post("/api/v1/interviews")
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({
        applicationId,
        roundType: "TECHNICAL",
        scheduledAt: new Date(Date.now() + 86400_000).toISOString(),
        mode: "ONLINE",
        meetingOrLocation: "https://meet.example.com/round1",
        interviewerName: "Ananya Tech Lead",
      });
    expect(interviewRes.status).toBe(201);
    const interviewId = interviewRes.body.interview._id as string;

    const feedbackRes = await request(app)
      .patch(`/api/v1/interviews/${interviewId}/feedback`)
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({
        result: "PASSED",
        score: 92,
        feedback: "Excellent system design",
        markSelected: true,
      });
    expect(feedbackRes.status).toBe(200);
    expect(feedbackRes.body.interview.result).toBe("PASSED");

    // 6. Issue offer
    const offerRes = await request(app)
      .post("/api/v1/offers")
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({
        applicationId,
        ctc: 14.5,
        joiningDate: new Date(Date.now() + 30 * 86400_000).toISOString(),
      });
    expect(offerRes.status).toBe(201);
    expect(offerRes.body.offer.status).toBe("ISSUED");
    const offerId = offerRes.body.offer._id as string;

    // 7. Student accepts offer
    const acceptRes = await request(app)
      .post(`/api/v1/offers/${offerId}/respond`)
      .set("Authorization", `Bearer ${eligibleStudentToken}`)
      .send({ decision: "ACCEPTED", remarks: "Excited to join!" });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.offer.status).toBe("ACCEPTED");

    // Verify application & candidate synced to PLACED
    const updatedCand = await Candidate.findOne({ email: "meera@alpha.edu" }).lean();
    expect(updatedCand?.placementStatus).toBe("PLACED");

    // 8. Staff confirms joining
    const joinRes = await request(app)
      .patch(`/api/v1/offers/${offerId}/joining`)
      .set("Authorization", `Bearer ${officerAToken}`)
      .send({ joiningStatus: "JOINED" });
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.offer.joiningStatus).toBe("JOINED");

    // 9. Verify notifications were created for student & can be marked read
    const notifRes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${eligibleStudentToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(3);

    const readAll = await request(app)
      .post("/api/v1/notifications/read-all")
      .set("Authorization", `Bearer ${eligibleStudentToken}`);
    expect(readAll.status).toBe(200);
    expect(readAll.body.modifiedCount).toBeGreaterThanOrEqual(3);

    // 10. Cross-tenant isolation: Admin B sees 0 applications in College B
    const crossApps = await request(app)
      .get("/api/v1/applications")
      .set("Authorization", `Bearer ${adminBToken}`);
    expect(crossApps.status).toBe(200);
    expect(crossApps.body.items).toHaveLength(0);
  });
});
