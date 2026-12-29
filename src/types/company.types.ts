import { z } from "zod";

const text = z.string().nullish();

export const companySchema = z.object({
  id: z.number().int().positive(),

  company_name: z.string().min(1),

  company_code: z.string().min(1),

  legal_name: text,

  email: text,

  phone: text,

  gst_number: text,

  pan_number: text,

  address: text,

  city: text,

  state: text,

  pincode: text,

  country: text,

  logo: text,

  logo_public_id: text,

  status: z.enum([
    "ACTIVE",
    "INACTIVE",
  ]),
});

export const companyListSchema = z.object({
  success: z.literal(true).optional(),

  companies: z.array(companySchema),
});

export const createCompanySchema = z.object({
  success: z.literal(true),

  message: z.string(),

  company: companySchema,

  next_action: z.string(),
});

export type Company = z.infer<
  typeof companySchema
>;

export type CreateCompanyResponse = z.infer<
  typeof createCompanySchema
>;