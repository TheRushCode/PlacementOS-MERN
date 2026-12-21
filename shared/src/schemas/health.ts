import { z } from "zod";

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  timestamp: z.string(),
  uptimeSeconds: z.number(),
  aiEnabled: z.boolean(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
