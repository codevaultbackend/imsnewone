"use client";
import { api } from "@/config/api";
import { z } from "zod";
import { ApiError, request } from "@/lib/ims-http";
import { loginResponse } from "./contracts";
import { startSession } from "./session";
export { ApiError };

export async function authenticate(
  email: string,
  password: string,
  signal?: AbortSignal,
) {
  const address = email.trim().toLowerCase();
  if (new TextEncoder().encode(password).length > 72)
    throw new ApiError("Password exceeds the 72-byte limit.");
  if (!address || !password) return null;
  try {
    const data = await request(api.login, {
      method: "POST",
      data: { email: address, password },
      signal,
    });
    if (signal?.aborted) throw new ApiError("Sign-in cancelled.");
    if (z.object({ success: z.literal(false) }).safeParse(data).success)
      return null;
    const parsed = loginResponse.safeParse(data);
    if (!parsed.success)
      throw new ApiError("The login response is incomplete or unsupported.");
    startSession(parsed.data);
    return parsed.data.user;
  } catch (error) {
    if (error instanceof ApiError && [400, 401, 422].includes(error.status))
      return null;
    throw error;
  }
}
const recovery = api.recovery;
export const recoveryEnabled = Boolean(
  recovery.request && recovery.verify && recovery.reset,
);
async function recover(
  path: string | undefined,
  data: Record<string, string>,
  signal?: AbortSignal,
) {
  if (!path || !recoveryEnabled)
    throw new ApiError("Contact your administrator to reset your password.");
  return request(path, { method: "POST", data, signal });
}
const ok = z.object({ success: z.literal(true) });
export async function sendCode(email: string, signal?: AbortSignal) {
  return ok.safeParse(
    await recover(recovery.request, { email: email.trim() }, signal),
  ).success;
}
export async function confirmCode(
  email: string,
  otp: string,
  signal?: AbortSignal,
) {
  try {
    const result = await recover(
      recovery.verify,
      { email: email.trim(), otp },
      signal,
    );
    const token = z.string().trim().min(1);
    const parsed = z
      .object({
        success: z.literal(true).optional(),
        resetToken: token.optional(),
        data: z.object({ resetToken: token }).optional(),
      })
      .safeParse(result);
    return parsed.data?.resetToken ?? parsed.data?.data?.resetToken;
  } catch (e) {
    if (e instanceof ApiError && [400, 401, 410, 422].includes(e.status))
      return;
    throw e;
  }
}
export async function updatePassword(
  resetToken: string,
  newPassword: string,
  confirmPassword: string,
  signal?: AbortSignal,
) {
  try {
    return ok.safeParse(
      await recover(
        recovery.reset,
        { resetToken, newPassword, confirmPassword },
        signal,
      ),
    ).success;
  } catch (e) {
    if (e instanceof ApiError && [401, 410].includes(e.status)) return false;
    throw e;
  }
}
