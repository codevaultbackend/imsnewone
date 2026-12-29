import { api } from "@/config/api";
import { z } from "zod";
import { protectedRequest } from "@/features/auth/session";
import { ApiError } from "@/lib/ims-http";
export const id = z.number().int().positive().max(2147483647);
const text = z.string().nullish();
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
  pincode: z.union([z.string(), z.number()]).nullish(),
});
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
const employee = z.object({
  id,
  branch_id: id,
  name: z.string(),
  email: z.string(),
  designation: text,
  employee_code: text,
  is_active: z.boolean(),
  permissions: z.object({
    sales: z.boolean(),
    purchase: z.boolean(),
    inventory: z.boolean(),
  }),
  phone: text,
  address: text,
  department: text,
  joining_date: text,
  date_of_birth: text,
  pan_masked: text,
  aadhaar_last4: text,
});
export type Company = z.infer<typeof company>;
export type Store = z.infer<typeof store>;
export type Employee = z.infer<typeof employee>;
export const companies = z.object({ companies: z.array(company) });
export const stores = z.object({ stores: z.array(store) });
export const employees = z.object({ employees: z.array(employee) });
export const detail = z.object({ employee });
export const companyPath = () => api.companies;
export const storePath = (cid: number) =>
  `${companyPath()}/${id.parse(cid)}/${api.stores}`;
export const createEmployeePath = (cid: number, bid: number) =>
  `${storePath(cid)}/${id.parse(bid)}/${api.employees}`;
export const staffPath = (bid: number) =>
  `${api.stores}/${id.parse(bid)}/${api.employees}`;
export const profilePath = (bid: number, uid: number) =>
  `${staffPath(bid)}/${id.parse(uid)}`;
export const permissionPath = (bid: number, uid: number) =>
  `${profilePath(bid, uid)}/${api.permissions}`;
export async function save(
  path: string,
  method: "PATCH" | "POST",
  data: unknown,
) {
  const response = await protectedRequest(path, { method, data });
  const schema =
    path === companyPath()
      ? z.object({ company })
      : path.endsWith(`/${api.stores}`)
        ? z.object({ store })
        : detail;
  if (!schema.safeParse(response).success)
    throw new ApiError(
      "Unexpected response. Refresh the list before retrying.",
    );
}
export function values(form: HTMLFormElement) {
  const out: Record<string, string> = {};
  for (const [key, raw] of new FormData(form)) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    out[key] = key === "password" ? raw : raw.trim();
  }
  return out;
}
export function passwordOk(value: string) {
  return (
    Array.from(value).length >= 12 &&
    new TextEncoder().encode(value).length <= 72
  );
}
