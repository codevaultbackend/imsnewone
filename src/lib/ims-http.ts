import { api } from "@/config/api";
import axios from "axios";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export function apiUrl(path: string, root = api.baseUrl()) {
  if (!root)
    throw new ApiError(
      "Check NEXT_PUBLIC_IMS_API_URL in .env.local. Use the backend origin or its /sql/v3 URL and restart Next.js.",
    );
  let base: URL, target: URL;
  try {
    base = new URL(root.replace(/\/+$/, "") + "/");
    target = new URL(path, base);
  } catch {
    throw new ApiError("Invalid API configuration.");
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  if (
    (base.protocol !== "https:" && !(local && base.protocol === "http:")) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    !path ||
    target.origin !== base.origin ||
    target.username ||
    target.password ||
    target.hash ||
    !target.pathname.startsWith(base.pathname)
  )
    throw new ApiError("Invalid IMS endpoint.");
  return target.href;
}
const http = axios.create({
  adapter: "fetch",
  fetchOptions: {
    redirect: "error",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  },
  timeout: api.timeout,
  withCredentials: false,
  headers: { Accept: "application/json" },
});
export type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  data?: unknown;
  responseType?: "blob";
  signal?: AbortSignal;
};
export async function request(
  path: string,
  options: Options = {},
  bearer?: string,
): Promise<unknown> {
  const root = api.baseUrl();
  const url = path.startsWith("/api/")
    ? apiUrl(path.slice(5), root ? new URL("/api/", root).href : "")
    : apiUrl(path);
  try {
    const response = await http.request<unknown>({
      ...options,
      url,
      headers: bearer
        ? {
            Accept:
              options.responseType === "blob"
                ? "application/pdf,image/png,image/jpeg,application/octet-stream"
                : "application/json",
            Authorization: "Bearer " + bearer,
          }
        : {},
    });
    if (
      response.data &&
      typeof response.data === "object" &&
      "success" in response.data &&
      response.data.success === false
    ) {
      const failure = response.data as Record<string, unknown>;
      const detail = failure.error || failure.message;
      throw new ApiError(
        typeof detail === "string" && detail.length <= 180
          ? detail
          : "Request was rejected.",
        response.status,
      );
    }
    return response.status === 204 ? { success: true } : response.data;
  } catch (error) {
    // Never propagate the raw Axios error, which can contain passwords and headers.
    if (options.signal?.aborted) throw new ApiError("Request cancelled.");
    if (error instanceof ApiError) throw error;
    if (!axios.isAxiosError(error)) throw new ApiError("Request failed.");
    const status = error.response?.status ?? 0;
    if ([400, 404, 409, 422, 503].includes(status)) {
      const body = error.response?.data;
      const message = body?.error || body?.message;
      const fallback =
        status === 409
          ? "Duplicate record or conflicting update."
          : status === 404
            ? "Record unavailable."
            : status === 503
              ? "Service unavailable."
              : "Check the submitted fields.";
      throw new ApiError(
        typeof message === "string" && message.length <= 160 && status < 500
          ? message
          : fallback,
        status,
      );
    }
    if (status === 429)
      throw new ApiError("Too many requests. Wait before retrying.", status);
    if (status === 403) {
      const msg = error.response?.data?.error || error.response?.data?.message;
      throw new ApiError(
        path.startsWith("sales/") &&
          typeof msg === "string" &&
          msg.length <= 160
          ? msg
          : "Access denied.",
        status,
      );
    }
    if (status === 401)
      throw new ApiError("Your session expired. Sign in again.", status);
    if (error.code === "ETIMEDOUT" || error.code === "ECONNABORTED")
      throw new ApiError("The server took too long. Please retry.");
    throw new ApiError(
      status >= 500
        ? "Service unavailable. Try again later."
        : status
          ? "Request rejected. Check your details."
          : "Cannot reach the service. Check your connection.",
      status,
    );
  }
}
