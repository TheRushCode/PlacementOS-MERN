import type {
  EligibilityReason,
  EligibilityResult,
  ProficiencyLevel,
} from "@placementos/shared";
import { Types } from "mongoose";
import { Candidate, type ICandidate } from "../models/Candidate.js";
import { College } from "../models/College.js";
import { Job, type IJob } from "../models/Job.js";

const PROFICIENCY_RANK: Record<ProficiencyLevel, number> = {
  BASIC: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
};

type IdLike = string | Types.ObjectId | { _id: Types.ObjectId | string };

function extractId(ref: IdLike): string {
  if (typeof ref === "string") return ref;
  if (ref instanceof Types.ObjectId) return ref.toString();
  if (typeof ref === "object" && ref !== null && "_id" in ref) {
    return ref._id.toString();
  }
  return String(ref);
}

export interface EligibilityCandidateInput {
  collegeId: string | Types.ObjectId;
  isActive: boolean;
  verificationStatus: string;
  qualificationId?: string | Types.ObjectId | null;
  qualification: string;
  branch?: string;
  passingYear: number;
  cgpa?: number | null;
  percentage?: number | null;
  tenthPercentage?: number | null;
  twelfthPercentage?: number | null;
  diplomaPercentage?: number | null;
  backlogCount: number;
  historyBacklogCount: number;
  experienceYears: number;
  primaryTechnology?: string;
  placementStatus: string;
  skills: Array<{
    skillId: string | Types.ObjectId;
    proficiencyLevel: ProficiencyLevel;
  }>;
}

export interface EligibilityJobInput {
  collegeId: string | Types.ObjectId;
  status: string;
  applicationDeadline?: Date;
  eligibilityCriteria: {
    minCgpa?: number | null;
    minPercentage?: number | null;
    minTenthPercentage?: number | null;
    minTwelfthPercentage?: number | null;
    minDiplomaPercentage?: number | null;
    maxActiveBacklogs: number;
    maxHistoryBacklogs?: number | null;
    allowedBranches: string[];
    allowedGraduationYears: number[];
    allowedQualificationIds: Array<string | Types.ObjectId>;
    allowedQualifications: string[];
    allowAlreadyPlaced: boolean;
    requireVerifiedProfile: boolean;
    minExperienceYears?: number;
    requiredTechnology?: string | null;
  };
  requiredSkills: Array<{
    skillId: IdLike;
    mandatory: boolean;
    minProficiency?: ProficiencyLevel;
  }>;
}

export interface EligibilityOptions {
  now?: Date;
  checkDeadline?: boolean;
  checkPublished?: boolean;
  requireProfileVerificationPolicy?: boolean;
  activeOffersCount?: number;
  maxOffersPerStudent?: number;
}

export function evaluateCandidateEligibility(
  candidate: EligibilityCandidateInput,
  job: EligibilityJobInput,
  options: EligibilityOptions = {}
): EligibilityResult {
  const reasons: EligibilityReason[] = [];
  const passed: string[] = [];
  const matchedSkills: string[] = [];
  const missingMandatorySkills: string[] = [];

  const criteria = job.eligibilityCriteria;
  const now = options.now ?? new Date();

  const record = (ok: boolean, code: string, passMsg: string, failMsg: string) => {
    if (ok) {
      passed.push(passMsg);
    } else {
      reasons.push({ code, message: failMsg });
    }
  };

  // 1. Candidate active & tenant match
  const sameTenant =
    candidate.collegeId.toString() === job.collegeId.toString();
  record(
    candidate.isActive && sameTenant,
    "CANDIDATE_ACTIVE_TENANT",
    "Candidate profile is active in the same college",
    !sameTenant
      ? "Candidate does not belong to this college tenant."
      : "Candidate profile is inactive."
  );

  // Optional job status & deadline checks (when evaluating for application/listing)
  if (options.checkPublished) {
    record(
      job.status === "PUBLISHED",
      "JOB_PUBLISHED",
      "Job is published",
      "Job is not currently open for applications."
    );
  }
  if (options.checkDeadline && job.applicationDeadline) {
    const deadlineEnd = new Date(job.applicationDeadline);
    deadlineEnd.setUTCHours(23, 59, 59, 999);
    record(
      now.getTime() <= deadlineEnd.getTime(),
      "APPLICATION_WINDOW",
      "Within application deadline",
      "Application deadline has passed."
    );
  }

  // 2. Profile verification requirement
  const requireVerified =
    criteria.requireVerifiedProfile ||
    Boolean(options.requireProfileVerificationPolicy);
  if (requireVerified) {
    record(
      candidate.verificationStatus === "VERIFIED",
      "PROFILE_VERIFIED",
      "Candidate profile is verified",
      "Candidate profile must be verified before applying."
    );
  } else {
    passed.push("Profile verification not required");
  }

  // 3. Qualification match
  const hasQualIdRule = criteria.allowedQualificationIds.length > 0;
  const hasQualNameRule = criteria.allowedQualifications.length > 0;
  if (hasQualIdRule || hasQualNameRule) {
    const idMatch =
      hasQualIdRule &&
      candidate.qualificationId != null &&
      criteria.allowedQualificationIds.some(
        (qid) => qid.toString() === candidate.qualificationId?.toString()
      );
    const nameMatch =
      hasQualNameRule &&
      criteria.allowedQualifications.some(
        (q) => q.toLowerCase() === candidate.qualification.trim().toLowerCase()
      );
    record(
      Boolean(idMatch || nameMatch),
      "QUALIFICATION_MATCH",
      "Qualification meets job criteria",
      `Qualification '${candidate.qualification}' is not in the accepted list.`
    );
  } else {
    passed.push("All qualifications accepted");
  }

  // 4. Branch / Department match
  if (criteria.allowedBranches.length > 0) {
    const branchMatch =
      Boolean(candidate.branch) &&
      criteria.allowedBranches.some(
        (b) => b.toLowerCase() === candidate.branch?.trim().toLowerCase()
      );
    record(
      branchMatch,
      "BRANCH_MATCH",
      "Branch is eligible",
      candidate.branch
        ? `Branch '${candidate.branch}' is not eligible for this role.`
        : "Candidate branch is missing."
    );
  } else {
    passed.push("All branches accepted");
  }

  // 5. Graduation year / Batch match
  if (criteria.allowedGraduationYears.length > 0) {
    record(
      criteria.allowedGraduationYears.includes(candidate.passingYear),
      "GRADUATION_YEAR_MATCH",
      "Graduation year is eligible",
      `Graduation year ${candidate.passingYear} is not in allowed batches (${criteria.allowedGraduationYears.join(", ")}).`
    );
  } else {
    passed.push("All graduation years accepted");
  }

  // 6. Minimum CGPA (and optional verified degree percentage — no inferred conversion)
  if (criteria.minCgpa != null) {
    record(
      candidate.cgpa != null && candidate.cgpa >= criteria.minCgpa,
      "MIN_CGPA",
      `CGPA meets minimum ${criteria.minCgpa}`,
      candidate.cgpa == null
        ? `CGPA is missing (minimum ${criteria.minCgpa} required).`
        : `CGPA ${candidate.cgpa} is below minimum ${criteria.minCgpa}.`
    );
  } else {
    passed.push("No CGPA cutoff");
  }

  if (criteria.minPercentage != null) {
    record(
      candidate.percentage != null &&
        candidate.percentage >= criteria.minPercentage,
      "MIN_PERCENTAGE",
      `Verified percentage meets minimum ${criteria.minPercentage}%`,
      candidate.percentage == null
        ? `Verified degree percentage is missing (minimum ${criteria.minPercentage}% required).`
        : `Percentage ${candidate.percentage}% is below minimum ${criteria.minPercentage}%.`
    );
  }

  // 7. Minimum 10th percentage
  if (criteria.minTenthPercentage != null) {
    record(
      candidate.tenthPercentage != null &&
        candidate.tenthPercentage >= criteria.minTenthPercentage,
      "MIN_TENTH_PERCENTAGE",
      `10th percentage meets minimum ${criteria.minTenthPercentage}%`,
      candidate.tenthPercentage == null
        ? `10th percentage is missing (minimum ${criteria.minTenthPercentage}% required).`
        : `10th percentage ${candidate.tenthPercentage}% is below minimum ${criteria.minTenthPercentage}%.`
    );
  } else {
    passed.push("No 10th percentage cutoff");
  }

  // 8. Minimum 12th / Diploma percentage
  if (
    criteria.minTwelfthPercentage != null ||
    criteria.minDiplomaPercentage != null
  ) {
    const twelfthOk =
      criteria.minTwelfthPercentage != null &&
      candidate.twelfthPercentage != null &&
      candidate.twelfthPercentage >= criteria.minTwelfthPercentage;
    const diplomaOk =
      criteria.minDiplomaPercentage != null &&
      candidate.diplomaPercentage != null &&
      candidate.diplomaPercentage >= criteria.minDiplomaPercentage;

    record(
      twelfthOk || diplomaOk,
      "MIN_TWELFTH_OR_DIPLOMA",
      "12th/Diploma percentage meets cutoff",
      "12th or Diploma percentage is missing or below the required cutoff."
    );
  } else {
    passed.push("No 12th/Diploma percentage cutoff");
  }

  // 9. Active backlogs limit
  record(
    candidate.backlogCount <= criteria.maxActiveBacklogs,
    "MAX_ACTIVE_BACKLOGS",
    `Active backlogs (${candidate.backlogCount}) within limit (${criteria.maxActiveBacklogs})`,
    `Active backlogs (${candidate.backlogCount}) exceed maximum allowed (${criteria.maxActiveBacklogs}).`
  );

  // 10. History backlogs limit
  if (criteria.maxHistoryBacklogs != null) {
    record(
      candidate.historyBacklogCount <= criteria.maxHistoryBacklogs,
      "MAX_HISTORY_BACKLOGS",
      `History backlogs (${candidate.historyBacklogCount}) within limit (${criteria.maxHistoryBacklogs})`,
      `History backlogs (${candidate.historyBacklogCount}) exceed maximum allowed (${criteria.maxHistoryBacklogs}).`
    );
  } else {
    passed.push("No history backlog limit");
  }

  // 11. Placement status / College placement policy
  const maxOffers = options.maxOffersPerStudent;
  const activeOffers = options.activeOffersCount ?? 0;
  const withinOfferCap =
    maxOffers == null || activeOffers < maxOffers;
  const placementOk =
    (criteria.allowAlreadyPlaced || candidate.placementStatus !== "PLACED") &&
    withinOfferCap;

  record(
    placementOk,
    "PLACEMENT_POLICY",
    "Placement status satisfies job and college policy",
    !withinOfferCap
      ? `Maximum offers limit (${maxOffers}) reached.`
      : "Candidate is already placed and job does not allow placed candidates."
  );

  // Optional experience & technology checks from legacy parity
  if ((criteria.minExperienceYears ?? 0) > 0) {
    record(
      candidate.experienceYears >= (criteria.minExperienceYears ?? 0),
      "MIN_EXPERIENCE",
      "Experience meets minimum",
      `Experience (${candidate.experienceYears} yrs) is below minimum (${criteria.minExperienceYears} yrs).`
    );
  }

  if (criteria.requiredTechnology) {
    const techMatch =
      Boolean(candidate.primaryTechnology) &&
      candidate.primaryTechnology?.trim().toLowerCase() ===
        criteria.requiredTechnology.trim().toLowerCase();
    record(
      techMatch,
      "REQUIRED_TECHNOLOGY",
      `Primary technology matches ${criteria.requiredTechnology}`,
      `Required technology '${criteria.requiredTechnology}' does not match candidate profile.`
    );
  }

  // 12. Mandatory job skill requirements & optional skill match score
  const candidateSkillMap = new Map<string, ProficiencyLevel>();
  for (const cs of candidate.skills) {
    candidateSkillMap.set(extractId(cs.skillId), cs.proficiencyLevel);
  }

  for (const reqSkill of job.requiredSkills) {
    const idStr = extractId(reqSkill.skillId);
    const actualLevel = candidateSkillMap.get(idStr);
    const minLevel = reqSkill.minProficiency ?? "BASIC";
    const meetsProficiency =
      actualLevel != null &&
      PROFICIENCY_RANK[actualLevel] >= PROFICIENCY_RANK[minLevel];

    if (meetsProficiency) {
      matchedSkills.push(idStr);
    } else if (reqSkill.mandatory) {
      missingMandatorySkills.push(idStr);
    }
  }

  record(
    missingMandatorySkills.length === 0,
    "MANDATORY_SKILLS",
    "All mandatory skills satisfied",
    `Missing or insufficient proficiency for mandatory skill(s): ${missingMandatorySkills.join(", ")}.`
  );

  const totalSkills = job.requiredSkills.length;
  const score =
    totalSkills === 0
      ? 100
      : Math.round((matchedSkills.length / totalSkills) * 100);

  return {
    eligible: reasons.length === 0,
    reasons,
    passed,
    matchedSkills,
    missingMandatorySkills,
    score,
    evaluatedAt: now.toISOString(),
  };
}

export async function getEligibleCandidatesForJob(
  collegeId: Types.ObjectId,
  job: IJob
): Promise<Array<{ candidate: ICandidate; result: EligibilityResult }>> {
  const [candidates, college] = await Promise.all([
    Candidate.find({ collegeId, isActive: true }).limit(5000).lean(),
    College.findById(collegeId).select("placementPolicy").lean(),
  ]);

  const results: Array<{ candidate: ICandidate; result: EligibilityResult }> = [];
  for (const candidate of candidates) {
    const result = evaluateCandidateEligibility(candidate, job, {
      requireProfileVerificationPolicy:
        college?.placementPolicy?.requireProfileVerification ?? false,
      maxOffersPerStudent: college?.placementPolicy?.maxOffersPerStudent,
    });
    if (result.eligible) {
      results.push({ candidate: candidate as unknown as ICandidate, result });
    }
  }
  return results;
}

export async function getEligibleJobsForCandidate(
  collegeId: Types.ObjectId,
  candidate: ICandidate
): Promise<Array<{ job: IJob; result: EligibilityResult }>> {
  const [jobs, college] = await Promise.all([
    Job.find({ collegeId, status: "PUBLISHED" })
      .populate("companyId", "name companyCode industry location tier")
      .populate("requiredSkills.skillId", "name category")
      .sort({ applicationDeadline: 1 })
      .limit(500)
      .lean(),
    College.findById(collegeId).select("placementPolicy").lean(),
  ]);

  return jobs.map((job) => ({
    job: job as unknown as IJob,
    result: evaluateCandidateEligibility(candidate, job, {
      checkPublished: true,
      checkDeadline: true,
      requireProfileVerificationPolicy:
        college?.placementPolicy?.requireProfileVerification ?? false,
      maxOffersPerStudent: college?.placementPolicy?.maxOffersPerStudent,
    }),
  }));
}
