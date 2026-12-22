import {
  EMPLOYMENT_TYPES,
  JOB_STATUSES,
  PROFICIENCY_LEVELS,
  WORK_MODES,
} from "../enums.js";
import { z } from "zod";

export const JobRequiredSkillSchema = z
  .object({
    skillId: z.string().trim().min(1),
    mandatory: z.boolean().default(true),
    minProficiency: z.enum(PROFICIENCY_LEVELS).optional(),
  })
  .strict();

export const EligibilityCriteriaSchema = z
  .object({
    minCgpa: z.coerce.number().min(0).max(10).nullable().optional(),
    minPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    minTenthPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    minTwelfthPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    minDiplomaPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    maxActiveBacklogs: z.coerce.number().int().min(0).max(50).default(0),
    maxHistoryBacklogs: z.coerce.number().int().min(0).max(50).nullable().optional(),
    allowedBranches: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
    allowedGraduationYears: z
      .array(z.coerce.number().int().min(1980).max(2100))
      .max(20)
      .default([]),
    allowedQualificationIds: z.array(z.string().trim().min(1)).max(50).default([]),
    allowedQualifications: z
      .array(z.string().trim().min(1).max(80))
      .max(50)
      .default([]),
    allowAlreadyPlaced: z.boolean().default(false),
    requireVerifiedProfile: z.boolean().default(true),
    minExperienceYears: z.coerce.number().min(0).max(40).default(0),
    requiredTechnology: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export const CreateJobSchema = z
  .object({
    jobCode: z.string().trim().max(40).optional(),
    title: z.string().trim().min(2).max(150),
    companyId: z.string().trim().min(1),
    description: z.string().trim().max(5000).optional(),
    jobType: z.enum(EMPLOYMENT_TYPES).default("FULL_TIME"),
    workMode: z.enum(WORK_MODES).default("ON_SITE"),
    location: z.string().trim().min(1).max(120),
    ctcMin: z.coerce.number().min(0).nullable().optional(),
    ctcMax: z.coerce.number().min(0).nullable().optional(),
    stipend: z.coerce.number().min(0).nullable().optional(),
    openings: z.coerce.number().int().min(1).default(1),
    applicationDeadline: z.string().trim().min(1),
    eligibilityCriteria: EligibilityCriteriaSchema.optional(),
    requiredSkills: z.array(JobRequiredSkillSchema).max(50).default([]),
  })
  .strict();

export const UpdateJobSchema = CreateJobSchema.omit({ companyId: true })
  .partial()
  .strict();

export const UpdateJobSkillsSchema = z
  .object({
    requiredSkills: z.array(JobRequiredSkillSchema).max(50),
  })
  .strict();

export const EligibilityReasonSchema = z
  .object({
    code: z.string(),
    message: z.string(),
  })
  .strict();

export const EligibilityResultSchema = z
  .object({
    eligible: z.boolean(),
    reasons: z.array(EligibilityReasonSchema).max(50),
    passed: z.array(z.string()).max(50),
    matchedSkills: z.array(z.string()).max(50),
    missingMandatorySkills: z.array(z.string()).max(50),
    score: z.number().min(0).max(100),
    evaluatedAt: z.string(),
  })
  .strict();

export type JobRequiredSkillInput = z.infer<typeof JobRequiredSkillSchema>;
export type EligibilityCriteriaInput = z.infer<typeof EligibilityCriteriaSchema>;
export type CreateJobInput = z.infer<typeof CreateJobSchema>;
export type UpdateJobInput = z.infer<typeof UpdateJobSchema>;
export type EligibilityReason = z.infer<typeof EligibilityReasonSchema>;
export type EligibilityResult = z.infer<typeof EligibilityResultSchema>;
export type JobStatusValue = (typeof JOB_STATUSES)[number];
