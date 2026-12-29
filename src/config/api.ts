export const API_PREFIX = "/sql/v3/";

function baseUrl(): string {
  const value = process.env.NEXT_PUBLIC_IMS_API_URL?.trim();
  if (!value) return "";
  const root = value.replace(/\/+$/, "").replace(/\/sql\/v3$/, "");
  if (!/^https?:\/\/[^/?#@\\\s]+$/i.test(root)) return "";
  return root + API_PREFIX;
}

export const api = {
  baseUrl,
  timeout: 60000,
  login: "login",
  analytics: "" as string, // Relative V3 route once the aggregate endpoint is deployed.
  userAnalytics:"dashboard-USER",
  me: "me",
  companies: "companies",
  stores: "stores",
  employees: "employees",
  permissions: "permissions",
  recovery: { request: "", verify: "", reset: "" },
} as const;

export type ApiConfig = typeof api;
