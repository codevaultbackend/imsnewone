// Compatibility imports for components from the earlier login patch.
"use client";
import {
  protectedRequest,
  signOut,
  useSessionUser,
} from "@/features/auth/session";
import type { Options } from "@/lib/ims-http";
export { loginResponse, type IMSUser } from "@/features/auth/contracts";
export function useIMSUser() {
  return useSessionUser() ?? null;
}
export function setSession(value: null) {
  if (value === null) signOut();
}
export async function imsRequest<T>(
  path: string,
  method: Options["method"] = "GET",
  data?: unknown,
) {
  return (await protectedRequest(path, { method, data })) as T;
}
