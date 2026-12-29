// ==========================================
// CENTRALIZED API CONFIGURATION
// ==========================================

export const API_PREFIX = "/sql/v3/";

function baseUrl(): string {
  const origin = process.env.NEXT_PUBLIC_IMS_API_URL
    ?.trim()
    .replace(/\/+$/, "");

  if (!origin) return "";

  if (!/^https?:\/\/[^/?#\\\s]+$/i.test(origin)) {
    throw new Error(
      "NEXT_PUBLIC_IMS_API_URL must contain only the backend origin.",
    );
  }

  return origin + API_PREFIX;
}

export const api = {
  baseUrl,

  timeout: 60000,

  // Authentication
  login: "login",
  me: "me",

  // Company management
  companies: "companies",

  // Store management
  stores: "stores",

  // Employee management
  employees: "employees",
  permissions: "permissions",

  // Password recovery
  recovery: {
    request: "",
    verify: "",
    reset: "",
  },
} as const;

export type ApiConfig = typeof api;