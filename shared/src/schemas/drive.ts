import { DRIVE_STATUSES, DRIVE_TYPES } from "../enums.js";
import { z } from "zod";

export const CreateDriveSchema = z
  .object({
    driveCode: z.string().trim().max(40).optional(),
    title: z.string().trim().min(2).max(150),
    jobId: z.string().trim().min(1),
    companyId: z.string().trim().min(1).optional(),
    driveType: z.enum(DRIVE_TYPES).default("ON_CAMPUS"),
    startDate: z.string().trim().min(1),
    endDate: z.string().trim().min(1),
    venueOrLink: z.string().trim().max(255).optional(),
  })
  .strict();

export const UpdateDriveSchema = CreateDriveSchema.omit({
  jobId: true,
  companyId: true,
})
  .partial()
  .strict();

export const UpdateDriveStatusSchema = z
  .object({
    status: z.enum(DRIVE_STATUSES),
  })
  .strict();

export type CreateDriveInput = z.infer<typeof CreateDriveSchema>;
export type UpdateDriveInput = z.infer<typeof UpdateDriveSchema>;
