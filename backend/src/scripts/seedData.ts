import bcrypt from "bcryptjs";
import { Application } from "../models/Application.js";
import { Candidate } from "../models/Candidate.js";
import { College } from "../models/College.js";
import { Company } from "../models/Company.js";
import { InterviewRound } from "../models/InterviewRound.js";
import { Job } from "../models/Job.js";
import { Offer } from "../models/Offer.js";
import { PlacementDrive } from "../models/PlacementDrive.js";
import { Qualification } from "../models/Qualification.js";
import { Skill } from "../models/Skill.js";
import { User } from "../models/User.js";

export interface DemoCredential {
  role: string;
  college: string;
  email: string;
  password: string;
  note: string;
}

export async function seedDemoData(): Promise<DemoCredential[]> {
  const demoPassword = "Password123!";
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  // 1. Two Colleges
  const collegeAlpha = await College.findOneAndUpdate(
    { code: "ALPHA" },
    {
      $setOnInsert: {
        name: "Alpha Institute of Technology",
        code: "ALPHA",
        domain: "alpha.edu",
        status: "ACTIVE",
        placementPolicy: {
          maxOffersPerStudent: 2,
          allowOffCampus: true,
          requireProfileVerification: true,
        },
        departments: [
          { name: "Computer Science & Engineering", code: "CSE" },
          { name: "Information Technology", code: "IT" },
          { name: "Electronics & Communication", code: "ECE" },
        ],
        courses: [
          { name: "B.Tech", code: "BTECH", durationYears: 4 },
          { name: "M.Tech", code: "MTECH", durationYears: 2 },
        ],
        batches: [
          { label: "2026 Batch", passingYear: 2026, isActive: true },
          { label: "2027 Batch", passingYear: 2027, isActive: true },
        ],
      },
    },
    { upsert: true, new: true }
  );

  const collegeBeta = await College.findOneAndUpdate(
    { code: "BETA" },
    {
      $setOnInsert: {
        name: "Beta Engineering University",
        code: "BETA",
        domain: "beta.edu",
        status: "ACTIVE",
        departments: [{ name: "Computer Science", code: "CSE" }],
        courses: [{ name: "B.E.", code: "BE", durationYears: 4 }],
        batches: [{ label: "2026 Batch", passingYear: 2026, isActive: true }],
      },
    },
    { upsert: true, new: true }
  );

  // 2. Demo Users across all 6 roles
  const userDefs = [
    {
      name: "Platform Super Admin",
      email: "super@placementos.app",
      role: "SUPER_ADMIN" as const,
      collegeId: null,
      note: "Global SaaS tenant admin",
    },
    {
      name: "Dr. Anjali Rao",
      email: "admin@alpha.edu",
      role: "COLLEGE_ADMIN" as const,
      collegeId: collegeAlpha._id,
      note: "Alpha College Admin",
    },
    {
      name: "Vikram Menon",
      email: "officer@alpha.edu",
      role: "PLACEMENT_OFFICER" as const,
      collegeId: collegeAlpha._id,
      note: "Alpha Placement Officer",
    },
    {
      name: "Prof. Kavita Iyer",
      email: "staff@alpha.edu",
      role: "DEPARTMENT_STAFF" as const,
      collegeId: collegeAlpha._id,
      note: "Alpha Dept Staff",
    },
    {
      name: "Siddharth Kulkarni",
      email: "recruiter@alpha.edu",
      role: "RECRUITER" as const,
      collegeId: collegeAlpha._id,
      note: "Alpha Recruiter",
    },
    {
      name: "Meera Nair",
      email: "meera@alpha.edu",
      role: "STUDENT" as const,
      collegeId: collegeAlpha._id,
      note: "Eligible Student (CGPA 8.9, 0 backlogs)",
    },
    {
      name: "Rohan Verma",
      email: "rohan@alpha.edu",
      role: "STUDENT" as const,
      collegeId: collegeAlpha._id,
      note: "Ineligible Student (CGPA 5.9, 2 backlogs)",
    },
    {
      name: "Beta College Admin",
      email: "admin@beta.edu",
      role: "COLLEGE_ADMIN" as const,
      collegeId: collegeBeta._id,
      note: "Beta Tenant Isolation Admin",
    },
  ];

  const userMap = new Map<string, string>();
  for (const u of userDefs) {
    const doc = await User.findOneAndUpdate(
      { email: u.email },
      {
        $setOnInsert: {
          name: u.name,
          email: u.email,
          passwordHash,
          role: u.role,
          collegeId: u.collegeId,
          isEmailVerified: true,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
    userMap.set(u.email, doc._id.toString());
  }

  // 3. Qualifications & Skills
  const qualBtech = await Qualification.findOneAndUpdate(
    { collegeId: collegeAlpha._id, code: "BTECH_CSE" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        name: "B.Tech CSE",
        code: "BTECH_CSE",
        level: "UNDERGRADUATE",
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  const skillTs = await Skill.findOneAndUpdate(
    { collegeId: collegeAlpha._id, normalizedName: "typescript" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        name: "TypeScript",
        normalizedName: "typescript",
        category: "Programming",
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  const skillReact = await Skill.findOneAndUpdate(
    { collegeId: collegeAlpha._id, normalizedName: "react" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        name: "React",
        normalizedName: "react",
        category: "Frontend",
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  // 4. Candidates (Eligible + Ineligible + Sample Placed)
  const candMeera = await Candidate.findOneAndUpdate(
    { collegeId: collegeAlpha._id, email: "meera@alpha.edu" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        userId: userMap.get("meera@alpha.edu"),
        candidateCode: "ALPHA-26-001",
        rollNumber: "CS2022001",
        fullName: "Meera Nair",
        email: "meera@alpha.edu",
        mobile: "9876500001",
        qualificationId: qualBtech._id,
        qualification: "B.Tech CSE",
        branch: "CSE",
        course: "B.Tech",
        passingYear: 2026,
        tenthPercentage: 92,
        twelfthPercentage: 90,
        percentage: 88,
        cgpa: 8.9,
        backlogCount: 0,
        historyBacklogCount: 0,
        experienceYears: 1,
        primaryTechnology: "TypeScript",
        verificationStatus: "VERIFIED",
        placementStatus: "NOT_PLACED",
        isActive: true,
        skills: [
          {
            skillId: skillTs._id,
            proficiencyLevel: "ADVANCED",
            yearsExperience: 2,
            isPrimary: true,
            verified: true,
          },
          {
            skillId: skillReact._id,
            proficiencyLevel: "INTERMEDIATE",
            yearsExperience: 1,
            isPrimary: false,
            verified: true,
          },
        ],
      },
    },
    { upsert: true, new: true }
  );

  await Candidate.findOneAndUpdate(
    { collegeId: collegeAlpha._id, email: "rohan@alpha.edu" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        userId: userMap.get("rohan@alpha.edu"),
        candidateCode: "ALPHA-26-002",
        rollNumber: "CS2022002",
        fullName: "Rohan Verma",
        email: "rohan@alpha.edu",
        mobile: "9876500002",
        qualificationId: qualBtech._id,
        qualification: "B.Tech CSE",
        branch: "CSE",
        course: "B.Tech",
        passingYear: 2026,
        tenthPercentage: 72,
        twelfthPercentage: 68,
        percentage: 60,
        cgpa: 5.9,
        backlogCount: 2,
        historyBacklogCount: 3,
        experienceYears: 0,
        primaryTechnology: "Java",
        verificationStatus: "VERIFIED",
        placementStatus: "NOT_PLACED",
        isActive: true,
        skills: [],
      },
    },
    { upsert: true, new: true }
  );

  const candPlaced = await Candidate.findOneAndUpdate(
    { collegeId: collegeAlpha._id, email: "arjun@alpha.edu" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        candidateCode: "ALPHA-26-003",
        rollNumber: "IT2022014",
        fullName: "Arjun Desai",
        email: "arjun@alpha.edu",
        mobile: "9876500003",
        qualificationId: qualBtech._id,
        qualification: "B.Tech CSE",
        branch: "IT",
        course: "B.Tech",
        passingYear: 2026,
        tenthPercentage: 89,
        twelfthPercentage: 86,
        percentage: 84,
        cgpa: 8.6,
        backlogCount: 0,
        historyBacklogCount: 0,
        primaryTechnology: "TypeScript",
        verificationStatus: "VERIFIED",
        placementStatus: "PLACED",
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );

  // 5. Companies with HR Contacts
  const acme = await Company.findOneAndUpdate(
    { collegeId: collegeAlpha._id, companyCode: "ACME" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        companyCode: "ACME",
        name: "Acme Cloud Systems",
        industry: "Cloud SaaS",
        website: "https://acme.example.com",
        location: "Bengaluru",
        tier: "DREAM",
        isActive: true,
        hrContacts: [
          {
            name: "Sonia Kapoor",
            email: "sonia@acme.example.com",
            phone: "9988776601",
            designation: "University Relations Lead",
            isPrimary: true,
          },
        ],
      },
    },
    { upsert: true, new: true }
  );

  const nova = await Company.findOneAndUpdate(
    { collegeId: collegeAlpha._id, companyCode: "NOVA" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        companyCode: "NOVA",
        name: "NovaFin Tech",
        industry: "FinTech",
        location: "Hyderabad",
        tier: "SUPER_DREAM",
        isActive: true,
        hrContacts: [
          {
            name: "Rajeshwari Iyer",
            email: "raj@novafin.example.com",
            phone: "9988776602",
            designation: "Talent Partner",
            isPrimary: true,
          },
        ],
      },
    },
    { upsert: true, new: true }
  );

  // 6. Draft & Published Jobs
  const officerId = userMap.get("officer@alpha.edu")!;
  const futureDeadline = new Date(Date.now() + 30 * 86400_000);

  const publishedJob = await Job.findOneAndUpdate(
    { collegeId: collegeAlpha._id, jobCode: "JOB-ACME-SDE" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        jobCode: "JOB-ACME-SDE",
        companyId: acme._id,
        createdBy: officerId,
        title: "Full-Stack Software Engineer",
        description: "Build scalable cloud SaaS workflows with TypeScript & React.",
        jobType: "FULL_TIME",
        workMode: "HYBRID",
        location: "Bengaluru",
        ctcMin: 12,
        ctcMax: 16,
        openings: 8,
        applicationDeadline: futureDeadline,
        status: "PUBLISHED",
        publishedAt: new Date(),
        eligibilityCriteria: {
          minCgpa: 7.5,
          maxActiveBacklogs: 0,
          allowedBranches: ["CSE", "IT"],
          allowedGraduationYears: [2026],
          requireVerifiedProfile: true,
          allowAlreadyPlaced: false,
        },
        requiredSkills: [
          { skillId: skillTs._id, mandatory: true, minProficiency: "INTERMEDIATE" },
        ],
      },
    },
    { upsert: true, new: true }
  );

  await Job.findOneAndUpdate(
    { collegeId: collegeAlpha._id, jobCode: "JOB-NOVA-DRAFT" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        jobCode: "JOB-NOVA-DRAFT",
        companyId: nova._id,
        createdBy: officerId,
        title: "Platform Reliability Intern",
        location: "Hyderabad",
        jobType: "INTERNSHIP",
        workMode: "ON_SITE",
        stipend: 50000,
        openings: 4,
        applicationDeadline: futureDeadline,
        status: "DRAFT",
        eligibilityCriteria: {
          minCgpa: 7.0,
          maxActiveBacklogs: 0,
          allowedBranches: ["CSE", "IT", "ECE"],
          allowedGraduationYears: [2026],
          requireVerifiedProfile: true,
        },
      },
    },
    { upsert: true, new: true }
  );

  // 7. Placement Drive
  await PlacementDrive.findOneAndUpdate(
    { collegeId: collegeAlpha._id, driveCode: "DRV-ACME-2026" },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        driveCode: "DRV-ACME-2026",
        title: "Acme Cloud Campus Drive 2026",
        jobId: publishedJob._id,
        companyId: acme._id,
        driveType: "ON_CAMPUS",
        startDate: new Date(Date.now() + 3 * 86400_000),
        endDate: new Date(Date.now() + 4 * 86400_000),
        venueOrLink: "Alpha Main Auditorium",
        status: "SCHEDULED",
        createdBy: officerId,
      },
    },
    { upsert: true, new: true }
  );

  // 8. Sample Placed Application, Interview, and Offer for Arjun
  const sampleApp = await Application.findOneAndUpdate(
    {
      collegeId: collegeAlpha._id,
      jobId: publishedJob._id,
      candidateId: candPlaced._id,
    },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        applicationCode: "APP-SEED-001",
        jobId: publishedJob._id,
        candidateId: candPlaced._id,
        companyId: acme._id,
        status: "PLACED",
        eligibilitySnapshot: {
          eligible: true,
          reasons: [],
          passed: ["All criteria satisfied"],
          matchedSkills: [skillTs._id.toString()],
          missingMandatorySkills: [],
          score: 100,
          evaluatedAt: new Date().toISOString(),
        },
        stageHistory: [
          {
            fromStatus: null,
            toStatus: "APPLIED",
            remarks: "Seeded application",
            changedBy: officerId,
            changedAt: new Date(),
          },
        ],
      },
    },
    { upsert: true, new: true }
  );

  await InterviewRound.findOneAndUpdate(
    { applicationId: sampleApp._id, roundNumber: 1 },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        applicationId: sampleApp._id,
        jobId: publishedJob._id,
        candidateId: candPlaced._id,
        roundNumber: 1,
        roundType: "TECHNICAL",
        scheduledAt: new Date(),
        mode: "ONLINE",
        interviewerName: "Ananya Tech Lead",
        feedback: "Strong TypeScript fundamentals.",
        score: 91,
        result: "PASSED",
        evaluatedBy: officerId,
        evaluatedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  await Offer.findOneAndUpdate(
    { applicationId: sampleApp._id },
    {
      $setOnInsert: {
        collegeId: collegeAlpha._id,
        offerCode: "OFR-SEED-001",
        applicationId: sampleApp._id,
        jobId: publishedJob._id,
        companyId: acme._id,
        candidateId: candPlaced._id,
        roleTitle: "Full-Stack Software Engineer",
        ctc: 15.5,
        status: "ACCEPTED",
        joiningStatus: "JOINED",
        issuedBy: officerId,
        respondedAt: new Date(),
        joinedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  // Ensure Meera has no pre-existing application to publishedJob so E2E can apply cleanly
  await Application.deleteMany({
    collegeId: collegeAlpha._id,
    jobId: publishedJob._id,
    candidateId: candMeera._id,
  });

  return userDefs.map((u) => ({
    role: u.role,
    college: u.collegeId ? (u.email.endsWith("@beta.edu") ? "BETA" : "ALPHA") : "GLOBAL",
    email: u.email,
    password: demoPassword,
    note: u.note,
  }));
}
