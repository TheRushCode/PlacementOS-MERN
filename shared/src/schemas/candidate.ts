import { PROFICIENCY_LEVELS, VERIFICATION_STATUSES } from "../enums.js";
import { z } from "zod";

export const QUALIFICATION_LEVELS = [
  "DIPLOMA",
  "UNDERGRADUATE",
  "POSTGRADUATE",
  "DOCTORATE",
  "OTHER",
] as const;

export const QualificationCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    code: z.string().trim().toUpperCase().min(1).max(24),
    level: z.enum(QUALIFICATION_LEVELS).default("UNDERGRADUATE"),
    isActive: z.boolean().default(true),
  })
  .strict();

export const QualificationUpdateSchema = QualificationCreateSchema.partial().strict();

export const SkillCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    category: z.string().trim().max(60).optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const SkillUpdateSchema = SkillCreateSchema.partial().strict();

export const CandidateSkillInputSchema = z
  .object({
    skillId: z.string().trim().min(1),
    proficiencyLevel: z.enum(PROFICIENCY_LEVELS).default("INTERMEDIATE"),
    yearsExperience: z.coerce.number().min(0).max(40).default(0),
    isPrimary: z.boolean().default(false),
  })
  .strict();

export const CandidateSkillUpdateSchema = CandidateSkillInputSchema.omit({
  skillId: true,
})
  .partial()
  .strict();

export const CreateCandidateSchema = z
  .object({
    candidateCode: z.string().trim().max(30).optional(),
    rollNumber: z.string().trim().max(40).optional(),
    fullName: z.string().trim().min(2).max(150),
    email: z.string().trim().toLowerCase().email().max(150),
    mobile: z.string().trim().min(7).max(20),
    dateOfBirth: z.string().trim().optional(),
    gender: z.string().trim().max(20).optional(),
    qualificationId: z.string().trim().optional(),
    qualification: z.string().trim().min(1).max(80),
    branch: z.string().trim().max(80).optional(),
    course: z.string().trim().max(80).optional(),
    passingYear: z.coerce.number().int().min(1980).max(2100),
    tenthPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    twelfthPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    diplomaPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    percentage: z.coerce.number().min(0).max(100).nullable().optional(),
    cgpa: z.coerce.number().min(0).max(10).nullable().optional(),
    backlogCount: z.coerce.number().int().min(0).max(50).default(0),
    historyBacklogCount: z.coerce.number().int().min(0).max(50).default(0),
    experienceYears: z.coerce.number().min(0).max(40).default(0),
    primaryTechnology: z.string().trim().max(80).optional(),
    currentLocation: z.string().trim().max(100).optional(),
    preferredLocation: z.string().trim().max(100).optional(),
    resumeUrl: z.string().url().optional(),
  })
  .strict();

export const UpdateCandidateSchema = CreateCandidateSchema.partial().strict();

export const VerifyCandidateSchema = z
  .object({
    verificationStatus: z.enum(VERIFICATION_STATUSES),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export const BulkImportCandidatesSchema = z
  .object({
    candidates: z.array(z.record(z.unknown())).min(1).max(500),
  })
  .strict();

export type QualificationCreateInput = z.infer<typeof QualificationCreateSchema>;
export type SkillCreateInput = z.infer<typeof SkillCreateSchema>;
export type CreateCandidateInput = z.infer<typeof CreateCandidateSchema>;
export type UpdateCandidateInput = z.infer<typeof UpdateCandidateSchema>;
export type VerifyCandidateInput = z.infer<typeof VerifyCandidateSchema>;
