import { JOINING_STATUSES } from "../enums.js";
import { z } from "zod";

export const IssueOfferSchema = z
  .object({
    applicationId: z.string().trim().min(1),
    roleTitle: z.string().trim().min(2).max(150).optional(),
    ctc: z.coerce.number().min(0),
    stipend: z.coerce.number().min(0).nullable().optional(),
    joiningDate: z.string().trim().optional(),
    offerLetterUrl: z.string().url().optional(),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export const RespondOfferSchema = z
  .object({
    decision: z.enum(["ACCEPTED", "DECLINED"]),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export const UpdateJoiningSchema = z
  .object({
    joiningStatus: z.enum(JOINING_STATUSES),
    actualJoiningDate: z.string().trim().optional(),
    remarks: z.string().trim().max(500).optional(),
  })
  .strict();

export type IssueOfferInput = z.infer<typeof IssueOfferSchema>;
export type RespondOfferInput = z.infer<typeof RespondOfferSchema>;
export type UpdateJoiningInput = z.infer<typeof UpdateJoiningSchema>;
