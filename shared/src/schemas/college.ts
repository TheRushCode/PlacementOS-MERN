import { RECORD_STATUSES } from "../enums.js";
import { z } from "zod";

export const DepartmentSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().toUpperCase().min(2).max(20),
    hodName: z.string().trim().max(120).optional(),
  })
  .strict();

export const CourseSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().toUpperCase().min(2).max(20),
    durationYears: z.coerce.number().int().min(1).max(6).default(4),
  })
  .strict();

export const BatchSchema = z
  .object({
    label: z.string().trim().min(2).max(60),
    passingYear: z.coerce.number().int().min(2000).max(2100),
    isActive: z.boolean().default(true),
  })
  .strict();

export const PlacementPolicySchema = z
  .object({
    maxOffersPerStudent: z.coerce.number().int().min(1).max(10).default(2),
    allowOffCampus: z.boolean().default(true),
    requireProfileVerification: z.boolean().default(true),
  })
  .strict();

export const CreateCollegeSchema = z
  .object({
    name: z.string().trim().min(2).max(180),
    code: z.string().trim().toUpperCase().min(2).max(32),
    domain: z.string().trim().toLowerCase().max(150).optional(),
    status: z.enum(RECORD_STATUSES).default("ACTIVE"),
    placementPolicy: PlacementPolicySchema.optional(),
    branding: z
      .object({
        primaryColor: z.string().trim().default("#3b82f6"),
        logoUrl: z.string().url().optional(),
      })
      .strict()
      .optional(),
    departments: z.array(DepartmentSchema).max(100).optional(),
    courses: z.array(CourseSchema).max(100).optional(),
    batches: z.array(BatchSchema).max(100).optional(),
  })
  .strict();

export const UpdateCollegeSchema = CreateCollegeSchema.partial().strict();

export const UpdateCollegeAcademicsSchema = z
  .object({
    departments: z.array(DepartmentSchema).max(100).optional(),
    courses: z.array(CourseSchema).max(100).optional(),
    batches: z.array(BatchSchema).max(100).optional(),
  })
  .strict();

export type CreateCollegeInput = z.infer<typeof CreateCollegeSchema>;
export type UpdateCollegeInput = z.infer<typeof UpdateCollegeSchema>;
export type UpdateCollegeAcademicsInput = z.infer<typeof UpdateCollegeAcademicsSchema>;
