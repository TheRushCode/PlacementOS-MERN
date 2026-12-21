import { z } from "zod";

export const ReportFilterSchema = z.object({
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  branch: z.string().trim().optional(),
  graduationYear: z.coerce.number().int().min(1980).max(2100).optional(),
  companyId: z.string().trim().optional(),
  technology: z.string().trim().optional(),
  qualification: z.string().trim().optional(),
  format: z.enum(["json", "csv"]).default("json"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export type ReportFilterInput = z.infer<typeof ReportFilterSchema>;
