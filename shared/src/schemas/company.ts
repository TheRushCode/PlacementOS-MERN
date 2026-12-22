import { z } from "zod";

export const COMPANY_TIERS = [
  "STANDARD",
  "DREAM",
  "SUPER_DREAM",
  "STARTUP",
  "ENTERPRISE",
] as const;

export const HrContactInputSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(150),
    phone: z.string().trim().min(7).max(20),
    designation: z.string().trim().max(100).optional(),
    isPrimary: z.boolean().default(false),
  })
  .strict();

export const HrContactUpdateSchema = HrContactInputSchema.partial().strict();

export const CreateCompanySchema = z
  .object({
    companyCode: z.string().trim().max(30).optional(),
    name: z.string().trim().min(2).max(180),
    industry: z.string().trim().max(100).optional(),
    website: z.string().trim().max(200).optional(),
    location: z.string().trim().max(120).optional(),
    tier: z.enum(COMPANY_TIERS).default("STANDARD"),
    hrContacts: z.array(HrContactInputSchema).max(50).optional(),
  })
  .strict();

export const UpdateCompanySchema = CreateCompanySchema.omit({
  hrContacts: true,
})
  .partial()
  .strict();

export const CompanyStatusSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export type HrContactInput = z.infer<typeof HrContactInputSchema>;
export type CreateCompanyInput = z.infer<typeof CreateCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof UpdateCompanySchema>;
