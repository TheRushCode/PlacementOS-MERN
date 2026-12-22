import { z } from "zod";

export const ReportFilterSchema = z
  .object({
    from: z.string().trim().max(20).optional(),
    to: z.string().trim().max(20).optional(),
    branch: z.string().trim().max(80).optional(),
    graduationYear: z.coerce.number().int().min(1980).max(2100).optional(),
    companyId: z.string().trim().max(64).optional(),
    technology: z.string().trim().max(80).optional(),
    qualification: z.string().trim().max(80).optional(),
    format: z.enum(["json", "csv"]).default("json"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

export type ReportFilterInput = z.infer<typeof ReportFilterSchema>;
