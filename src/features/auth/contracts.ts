import { z } from "zod";
const userSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  email: z.string().email(),
  role: z
    .enum(["super_admin", "user", "employee"])
    .transform((role) => (role === "employee" ? ("user" as const) : role)),
  company_name: z.string().nullish(),
  store_name: z.string().nullish(),
  branch_name: z.string().nullish(),
  is_active: z.boolean(),
  branch_id: z.number().int().positive().nullable(),
  company_id: z.number().int().positive().nullable(),
  employee_code: z.string().nullable(),
  designation: z.string().nullable(),
  permissions: z.object({
    sales: z.boolean(),
    purchase: z.boolean(),
    inventory: z.boolean(),
  }),
  branches: z.array(z.union([z.literal("ALL"), z.number().int().positive()])),
});
export const loginResponse = z.object({
  token: z.string().trim().min(1),
  user: userSchema,
});
export type IMSUser = z.infer<typeof userSchema>;
export type LoginResponse = z.infer<typeof loginResponse>;
export type Permission = keyof IMSUser["permissions"];
export function canAccess(
  user: IMSUser,
  permission: Permission,
  branch?: number,
) {
  return (
    user.is_active &&
    user.permissions[permission] &&
    (branch === undefined ||
      (Number.isSafeInteger(branch) &&
        branch > 0 &&
        (user.branches.includes(branch) || user.branches.includes("ALL"))))
  );
}
// Unverified exp is only a local expiry hint. The API verifies all bearer credentials.
export function expiryMs(token: string): number {
  const parts = token.split(".");
  if (
    parts.length !== 3 ||
    !parts.every((part) => /^[a-zA-Z0-9_-]+$/.test(part))
  )
    return 0;
  try {
    const { exp } = JSON.parse(
      atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    return Number.isSafeInteger(exp * 1000) && typeof exp === "number"
      ? exp * 1000
      : 0;
  } catch {
    return 0;
  }
}
