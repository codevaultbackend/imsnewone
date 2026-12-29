import { z } from "zod";

import { api } from "@/config/api";
import { protectedRequest } from "@/features/auth/session";
import { ApiError } from "@/lib/ims-http";

// ==========================================
// COMMON VALIDATION
// ==========================================

export const id = z
  .number()
  .int()
  .positive()
  .max(2147483647);

const text = z.string().nullish();

// ==========================================
// COMPANY SCHEMA
// ==========================================

const company = z.object({
  id,

  company_name: z.string(),
  company_code: z.string(),
  status: z.string(),

  email: text,
  phone: text,
  gst_number: text,
  address: text,
  city: text,
  state: text,
  country: text,

  pincode: z
    .union([z.string(), z.number()])
    .nullish(),
});

// ==========================================
// STORE SCHEMA
// ==========================================

const store = z.object({
  id,

  company_id: id,

  name: z.string(),
  code: z.string(),
  status: z.string(),

  location: text,
  state: text,
  type: text,
  address: text,
  city: text,
  email: text,
  contact_number: text,
});

// ==========================================
// EMPLOYEE PERMISSIONS SCHEMA
// ==========================================

const permissions = z.object({
  sales: z.boolean(),
  purchase: z.boolean(),
  inventory: z.boolean(),
});

// ==========================================
// EMPLOYEE SCHEMA
// ==========================================

const employee = z.object({
  id,

  branch_id: id,

  name: z.string(),
  email: z.string(),

  designation: text,
  employee_code: text,

  is_active: z.boolean(),

  permissions,

  phone: text,
  address: text,
  department: text,
  joining_date: text,
  date_of_birth: text,

  pan_masked: text,
  aadhaar_last4: text,
});

// ==========================================
// TYPESCRIPT TYPES
// ==========================================

export type Company = z.infer<typeof company>;

export type Store = z.infer<typeof store>;

export type Employee = z.infer<typeof employee>;

export type EmployeePermissions = z.infer<
  typeof permissions
>;

// ==========================================
// API RESPONSE SCHEMAS
// ==========================================

export const companies = z.object({
  companies: z.array(company),
});

export const stores = z.object({
  stores: z.array(store),
});

export const employees = z.object({
  employees: z.array(employee),
});

export const detail = z.object({
  employee,
});

export const companyResponse = z.object({
  company,
});

export const storeResponse = z.object({
  store,
});

// ==========================================
// COMPANY ENDPOINT
// GET /companies
// POST /companies
// ==========================================

export const companyPath = () => api.companies;

// ==========================================
// STORE ENDPOINT
// GET /companies/:companyId/stores
// POST /companies/:companyId/stores
// ==========================================

export const storePath = (
  companyId: number,
): string => {
  return [
    api.companies,
    id.parse(companyId),
    api.stores,
  ].join("/");
};

// ==========================================
// EMPLOYEE LIST ENDPOINT
// GET /stores/:branchId/employees
// ==========================================

export const staffPath = (
  branchId: number,
): string => {
  return [
    api.stores,
    id.parse(branchId),
    api.employees,
  ].join("/");
};

// ==========================================
// EMPLOYEE PROFILE ENDPOINT
// GET /stores/:branchId/employees/:userId
// PATCH /stores/:branchId/employees/:userId
// ==========================================

export const profilePath = (
  branchId: number,
  userId: number,
): string => {
  return [
    staffPath(branchId),
    id.parse(userId),
  ].join("/");
};

// ==========================================
// CREATE EMPLOYEE ENDPOINT
// POST /companies/:companyId/stores/:branchId/employees
// ==========================================

export const createEmployeePath = (
  companyId: number,
  branchId: number,
): string => {
  return [
    storePath(companyId),
    id.parse(branchId),
    api.employees,
  ].join("/");
};

// ==========================================
// EMPLOYEE PERMISSIONS ENDPOINT
// PATCH /stores/:branchId/employees/:userId/permissions
// ==========================================

export const permissionPath = (
  branchId: number,
  userId: number,
): string => {
  return [
    profilePath(branchId, userId),
    api.permissions,
  ].join("/");
};

// ==========================================
// API RESPONSE SCHEMA RESOLVER
// ==========================================

function getResponseSchema(path: string) {
  if (path === api.companies) {
    return companyResponse;
  }

  if (path.endsWith(`/${api.stores}`)) {
    return storeResponse;
  }

  return detail;
}

// ==========================================
// CENTRALIZED SAVE API HANDLER
// ==========================================

export async function save(
  path: string,
  method: "PATCH" | "POST",
  data: unknown,
) {
  const response = await protectedRequest(path, {
    method,
    data,
  });

  const schema = getResponseSchema(path);

  const parsed = schema.safeParse(response);

  if (!parsed.success) {
    throw new ApiError(
      "Unexpected API response. Refresh the list before retrying.",
    );
  }

  return parsed.data;
}

// ==========================================
// FORM DATA HANDLER
// ==========================================

export function values(
  form: HTMLFormElement,
): Record<string, string> {
  const out: Record<string, string> = {};

  const formData = new FormData(form);

  for (const [key, raw] of formData.entries()) {
    if (typeof raw !== "string") {
      continue;
    }

    if (!raw.trim()) {
      continue;
    }

    // Preserve password characters exactly.
    out[key] =
      key === "password"
        ? raw
        : raw.trim();
  }

  return out;
}

// ==========================================
// PASSWORD VALIDATION
// Minimum 12 characters
// Maximum 72 UTF-8 bytes
// ==========================================

export function passwordOk(
  value: string,
): boolean {
  return (
    Array.from(value).length >= 12 &&
    new TextEncoder().encode(value).length <= 72
  );
}