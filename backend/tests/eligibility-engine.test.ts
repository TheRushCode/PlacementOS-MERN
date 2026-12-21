import { Types } from "mongoose";
import { describe, expect, it } from "vitest";
import {
  evaluateCandidateEligibility,
  type EligibilityCandidateInput,
  type EligibilityJobInput,
} from "../src/services/eligibility.service.js";

const collegeId = new Types.ObjectId();
const skillTs = new Types.ObjectId();
const skillReact = new Types.ObjectId();
const skillDocker = new Types.ObjectId();
const qualBtech = new Types.ObjectId();

function baseCandidate(
  overrides: Partial<EligibilityCandidateInput> = {}
): EligibilityCandidateInput {
  return {
    collegeId,
    isActive: true,
    verificationStatus: "VERIFIED",
    qualificationId: qualBtech,
    qualification: "B.Tech CSE",
    branch: "CSE",
    passingYear: 2026,
    cgpa: 8.5,
    percentage: 85,
    tenthPercentage: 90,
    twelfthPercentage: 88,
    diplomaPercentage: null,
    backlogCount: 0,
    historyBacklogCount: 0,
    experienceYears: 1,
    primaryTechnology: "TypeScript",
    placementStatus: "NOT_PLACED",
    skills: [
      { skillId: skillTs, proficiencyLevel: "ADVANCED" },
      { skillId: skillReact, proficiencyLevel: "INTERMEDIATE" },
    ],
    ...overrides,
  };
}

function baseJob(
  overrides: Partial<EligibilityJobInput> = {}
): EligibilityJobInput {
  return {
    collegeId,
    status: "PUBLISHED",
    applicationDeadline: new Date("2027-01-31T23:59:59Z"),
    eligibilityCriteria: {
      minCgpa: 7.5,
      minPercentage: 70,
      minTenthPercentage: 75,
      minTwelfthPercentage: 75,
      minDiplomaPercentage: null,
      maxActiveBacklogs: 0,
      maxHistoryBacklogs: 1,
      allowedBranches: ["CSE", "IT"],
      allowedGraduationYears: [2026],
      allowedQualificationIds: [qualBtech],
      allowedQualifications: ["B.Tech CSE"],
      allowAlreadyPlaced: false,
      requireVerifiedProfile: true,
      minExperienceYears: 0,
      requiredTechnology: "TypeScript",
    },
    requiredSkills: [
      { skillId: skillTs, mandatory: true, minProficiency: "INTERMEDIATE" },
      { skillId: skillDocker, mandatory: false, minProficiency: "BASIC" },
    ],
    ...overrides,
  };
}

describe("Phase 4: 12-Point Eligibility Engine", () => {
  it("passes when all 12 rules and mandatory skills are satisfied", () => {
    const res = evaluateCandidateEligibility(baseCandidate(), baseJob(), {
      now: new Date("2026-12-21T00:00:00Z"),
      checkPublished: true,
      checkDeadline: true,
    });
    expect(res.eligible).toBe(true);
    expect(res.reasons).toHaveLength(0);
    expect(res.matchedSkills).toEqual([skillTs.toString()]);
    expect(res.score).toBe(50); // 1 of 2 skills matched (Docker is optional)
  });

  it("rule 1: fails when candidate is inactive or belongs to another college", () => {
    const inactive = evaluateCandidateEligibility(
      baseCandidate({ isActive: false }),
      baseJob()
    );
    expect(inactive.eligible).toBe(false);
    expect(inactive.reasons.some((r) => r.code === "CANDIDATE_ACTIVE_TENANT")).toBe(true);

    const otherTenant = evaluateCandidateEligibility(
      baseCandidate({ collegeId: new Types.ObjectId() }),
      baseJob()
    );
    expect(otherTenant.eligible).toBe(false);
    expect(otherTenant.reasons.some((r) => r.code === "CANDIDATE_ACTIVE_TENANT")).toBe(true);
  });

  it("rule 2: fails when profile verification is required and status is PENDING", () => {
    const res = evaluateCandidateEligibility(
      baseCandidate({ verificationStatus: "PENDING" }),
      baseJob()
    );
    expect(res.eligible).toBe(false);
    expect(res.reasons.some((r) => r.code === "PROFILE_VERIFIED")).toBe(true);
  });

  it("rule 3: fails when qualification does not match", () => {
    const res = evaluateCandidateEligibility(
      baseCandidate({
        qualificationId: new Types.ObjectId(),
        qualification: "MBA",
      }),
      baseJob()
    );
    expect(res.eligible).toBe(false);
    expect(res.reasons.some((r) => r.code === "QUALIFICATION_MATCH")).toBe(true);
  });

  it("rule 4 & 5: fails on disallowed branch, missing branch, or wrong graduation year", () => {
    const badBranch = evaluateCandidateEligibility(
      baseCandidate({ branch: "MECH" }),
      baseJob()
    );
    expect(badBranch.eligible).toBe(false);
    expect(badBranch.reasons.some((r) => r.code === "BRANCH_MATCH")).toBe(true);

    const missingBranch = evaluateCandidateEligibility(
      baseCandidate({ branch: undefined }),
      baseJob()
    );
    expect(missingBranch.eligible).toBe(false);
    expect(missingBranch.reasons.some((r) => r.code === "BRANCH_MATCH")).toBe(true);

    const badYear = evaluateCandidateEligibility(
      baseCandidate({ passingYear: 2025 }),
      baseJob()
    );
    expect(badYear.eligible).toBe(false);
    expect(badYear.reasons.some((r) => r.code === "GRADUATION_YEAR_MATCH")).toBe(true);
  });

  it("rule 6: enforces CGPA and verified percentage cutoffs without inferred conversion", () => {
    const boundary = evaluateCandidateEligibility(
      baseCandidate({ cgpa: 7.5, percentage: 70 }),
      baseJob()
    );
    expect(boundary.eligible).toBe(true);

    const missingPct = evaluateCandidateEligibility(
      baseCandidate({ cgpa: 9.5, percentage: null }),
      baseJob()
    );
    expect(missingPct.eligible).toBe(false);
    expect(missingPct.reasons.some((r) => r.code === "MIN_PERCENTAGE")).toBe(true);

    const lowCgpa = evaluateCandidateEligibility(
      baseCandidate({ cgpa: 7.49 }),
      baseJob()
    );
    expect(lowCgpa.eligible).toBe(false);
    expect(lowCgpa.reasons.some((r) => r.code === "MIN_CGPA")).toBe(true);
  });

  it("rule 7 & 8: enforces 10th and 12th/diploma percentage cutoffs", () => {
    const low10th = evaluateCandidateEligibility(
      baseCandidate({ tenthPercentage: null }),
      baseJob()
    );
    expect(low10th.eligible).toBe(false);
    expect(low10th.reasons.some((r) => r.code === "MIN_TENTH_PERCENTAGE")).toBe(true);

    const low12th = evaluateCandidateEligibility(
      baseCandidate({ twelfthPercentage: 70 }),
      baseJob()
    );
    expect(low12th.eligible).toBe(false);
    expect(low12th.reasons.some((r) => r.code === "MIN_TWELFTH_OR_DIPLOMA")).toBe(true);

    // Diploma satisfies 12th/diploma rule when diploma cutoff is configured
    const jobWithDiploma = baseJob();
    jobWithDiploma.eligibilityCriteria.minDiplomaPercentage = 75;
    const diplomaPass = evaluateCandidateEligibility(
      baseCandidate({ twelfthPercentage: null, diplomaPercentage: 80 }),
      jobWithDiploma
    );
    expect(diplomaPass.eligible).toBe(true);
  });

  it("rule 9 & 10: enforces active and history backlog limits", () => {
    const activeFail = evaluateCandidateEligibility(
      baseCandidate({ backlogCount: 1 }),
      baseJob()
    );
    expect(activeFail.eligible).toBe(false);
    expect(activeFail.reasons.some((r) => r.code === "MAX_ACTIVE_BACKLOGS")).toBe(true);

    const historyFail = evaluateCandidateEligibility(
      baseCandidate({ historyBacklogCount: 2 }),
      baseJob()
    );
    expect(historyFail.eligible).toBe(false);
    expect(historyFail.reasons.some((r) => r.code === "MAX_HISTORY_BACKLOGS")).toBe(true);
  });

  it("rule 11: enforces placement status and college max offers policy", () => {
    const alreadyPlaced = evaluateCandidateEligibility(
      baseCandidate({ placementStatus: "PLACED" }),
      baseJob()
    );
    expect(alreadyPlaced.eligible).toBe(false);
    expect(alreadyPlaced.reasons.some((r) => r.code === "PLACEMENT_POLICY")).toBe(true);

    const offerCapReached = evaluateCandidateEligibility(
      baseCandidate(),
      baseJob(),
      { activeOffersCount: 2, maxOffersPerStudent: 2 }
    );
    expect(offerCapReached.eligible).toBe(false);
    expect(offerCapReached.reasons.some((r) => r.code === "PLACEMENT_POLICY")).toBe(true);
  });

  it("rule 12: enforces mandatory skills & proficiency levels", () => {
    const insufficientSkill = evaluateCandidateEligibility(
      baseCandidate({
        skills: [{ skillId: skillTs, proficiencyLevel: "BASIC" }],
      }),
      baseJob()
    );
    expect(insufficientSkill.eligible).toBe(false);
    expect(insufficientSkill.missingMandatorySkills).toEqual([skillTs.toString()]);
    expect(insufficientSkill.reasons.some((r) => r.code === "MANDATORY_SKILLS")).toBe(true);
  });
});
