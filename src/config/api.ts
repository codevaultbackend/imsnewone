export const API_PREFIX = "/sql/v3/";

function baseUrl(): string {
  const origin = process.env.NEXT_PUBLIC_IMS_API_URL
    ?.trim()
    .replace(/\/+$/, "");

  if (!origin) return "";

  if (!/^https?:\/\/[^/?#\\\s]+$/i.test(origin)) {
    throw new Error(
      "NEXT_PUBLIC_IMS_API_URL must contain only the backend origin."
    );
  }

  return origin + API_PREFIX;
}

function endpoint(
  value: string | undefined,
  fallback: string
) {
  const path = value?.trim() || fallback;

  if (!/^[A-Za-z0-9_-]+$/.test(path)) {
    throw new Error(
      "Invalid IMS route configuration."
    );
  }

  return path;
}

const timeout = Number(
  process.env.NEXT_PUBLIC_IMS_TIMEOUT_MS || 60000
);

export const api = {
  baseUrl,

  timeout:
    Number.isSafeInteger(timeout) &&
    timeout > 0
      ? timeout
      : 60000,

  login: endpoint(
    process.env.NEXT_PUBLIC_IMS_LOGIN,
    "login"
  ),

  me: endpoint(
    process.env.NEXT_PUBLIC_IMS_ME,
    "me"
  ),

  companies: endpoint(
    process.env.NEXT_PUBLIC_IMS_COMPANIES,
    "companies"
  ),

  stores: endpoint(
    process.env.NEXT_PUBLIC_IMS_STORES,
    "stores"
  ),

  employees: endpoint(
    process.env.NEXT_PUBLIC_IMS_EMPLOYEES,
    "employees"
  ),

  permissions: endpoint(
    process.env.NEXT_PUBLIC_IMS_PERMISSIONS,
    "permissions"
  ),

  recovery: {
    request: "",
    verify: "",
    reset: "",
  },
} as const;

export type ApiConfig = typeof api;