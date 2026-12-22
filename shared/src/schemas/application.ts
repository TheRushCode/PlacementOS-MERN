import { APPLICATION_STAGES } from "../enums.js";
import { z } from "zod";

export const ApplyJobSchema = z
  .object({
    jobId: z.string().trim().min(1),
    driveId: z.string().trim().optional(),
    candidateId: z.string().trim().optional(),
  })
  .strict();

export const WithdrawApplicationSchema = z
  .object({
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export const UpdateApplicationStatusSchema = z
  .object({
    status: z.enum(APPLICATION_STAGES),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export const BulkUpdateApplicationStatusSchema = z
  .object({
    applicationIds: z.array(z.string().trim().min(1)).min(1).max(200),
    status: z.enum(["SHORTLISTED", "REJECTED", "SELECTED"]),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export type ApplyJobInput = z.infer<typeof ApplyJobSchema>;
export type UpdateApplicationStatusInput = z.infer<typeof UpdateApplicationStatusSchema>;
export type BulkUpdateApplicationStatusInput = z.infer<
  typeof BulkUpdateApplicationStatusSchema
>;
