import {
  INTERVIEW_MODES,
  INTERVIEW_RESULTS,
  INTERVIEW_ROUND_TYPES,
} from "../enums.js";
import { z } from "zod";

export const CreateInterviewSchema = z
  .object({
    applicationId: z.string().trim().min(1),
    roundNumber: z.coerce.number().int().min(1).max(20).optional(),
    roundType: z.enum(INTERVIEW_ROUND_TYPES).default("TECHNICAL"),
    scheduledAt: z.string().trim().min(1),
    mode: z.enum(INTERVIEW_MODES).default("ONLINE"),
    meetingOrLocation: z.string().trim().max(255).optional(),
    interviewerName: z.string().trim().max(120).optional(),
  })
  .strict();

export const SubmitInterviewFeedbackSchema = z
  .object({
    result: z.enum(INTERVIEW_RESULTS),
    score: z.coerce.number().min(0).max(100).nullable().optional(),
    feedback: z.string().trim().max(2000).optional(),
    markSelected: z.boolean().optional(),
  })
  .strict();

export type CreateInterviewInput = z.infer<typeof CreateInterviewSchema>;
export type SubmitInterviewFeedbackInput = z.infer<
  typeof SubmitInterviewFeedbackSchema
>;
