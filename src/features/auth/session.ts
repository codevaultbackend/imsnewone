"use client";

import { useSyncExternalStore } from "react";

import { api } from "@/config/api";

import {
  ApiError,
  request,
  type Options,
} from "@/lib/ims-http";

import {
  expiryMs,
  loginResponse,
  type LoginResponse,
} from "./contracts";

// ==========================================
// SESSION TYPES
// ==========================================

type Active = LoginResponse & {
  expires: number;
  controller: AbortController;
};

// ==========================================
// SESSION STATE
// ==========================================

let active: Active | null = null;

let timer:
  | ReturnType<typeof setTimeout>
  | undefined;

const subscribers = new Set<() => void>();

// ==========================================
// SESSION SUBSCRIPTION
// ==========================================

function subscribe(fn: () => void) {
  subscribers.add(fn);

  return () => {
    subscribers.delete(fn);
  };
}

function notify() {
  for (const fn of subscribers) {
    fn();
  }
}

// ==========================================
// TOKEN EXPIRY
// ==========================================

function checkExpiry() {
  clearTimeout(timer);

  if (!active) return;

  const ms = active.expires - Date.now();

  if (ms <= 0) {
    clearSession();
    return;
  }

  timer = setTimeout(
    checkExpiry,
    Math.min(ms, 2147483647),
  );
}

// ==========================================
// CROSS TAB LOGOUT
// ==========================================

function onOtherTab(event: StorageEvent) {
  if (
    event.key === "ims.logout" &&
    active &&
    event.newValue?.startsWith(
      active.user.id + ":",
    )
  ) {
    clearSession();
  }
}

// ==========================================
// CLEAR SESSION
// ==========================================

function clearSession() {
  const old = active;

  active = null;

  clearTimeout(timer);

  old?.controller.abort();

  if (typeof window !== "undefined") {
    window.removeEventListener(
      "focus",
      checkExpiry,
    );

    window.removeEventListener(
      "pageshow",
      checkExpiry,
    );

    window.removeEventListener(
      "storage",
      onOtherTab,
    );

    document.removeEventListener(
      "visibilitychange",
      checkExpiry,
    );
  }

  if (old) {
    notify();
  }
}

// ==========================================
// LOGOUT
// ==========================================

export function signOut() {
  const id = active?.user.id;

  clearSession();

  if (id) {
    try {
      localStorage.setItem(
        "ims.logout",
        id + ":" + Date.now(),
      );

      localStorage.removeItem("ims.logout");
    } catch {
      // Browser storage may be unavailable.
    }
  }
}

// ==========================================
// START SESSION
// ==========================================

export function startSession(
  value: LoginResponse,
) {
  const expires = expiryMs(value.token);

  if (expires <= Date.now()) {
    throw new ApiError(
      "Invalid or expired session. Sign in again.",
    );
  }

  if (!value.user.is_active) {
    throw new ApiError(
      "Your account is inactive. Contact your administrator.",
    );
  }

  clearSession();

  active = {
    ...value,
    expires,
    controller: new AbortController(),
  };

  if (typeof window !== "undefined") {
    window.addEventListener(
      "focus",
      checkExpiry,
    );

    window.addEventListener(
      "pageshow",
      checkExpiry,
    );

    window.addEventListener(
      "storage",
      onOtherTab,
    );

    document.addEventListener(
      "visibilitychange",
      checkExpiry,
    );
  }

  checkExpiry();

  notify();
}

// ==========================================
// CURRENT USER HOOK
// ==========================================

export function useSessionUser() {
  return useSyncExternalStore(
    subscribe,
    () => active?.user ?? null,
    () => undefined,
  );
}

// ==========================================
// AUTHENTICATED API REQUEST
// ==========================================

export async function protectedRequest(
  path: string,
  options: Options = {},
) {
  const current = active;

  if (
    !current ||
    current.expires <= Date.now()
  ) {
    clearSession();

    throw new ApiError(
      "Sign in again.",
      401,
    );
  }

  const signal = options.signal
    ? AbortSignal.any([
        current.controller.signal,
        options.signal,
      ])
    : current.controller.signal;

  try {
    const data = await request(
      path,
      {
        ...options,
        signal,
      },
      current.token,
    );

    if (
      active !== current ||
      signal.aborted
    ) {
      throw new ApiError("Session changed.");
    }

    return data;
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      active === current
    ) {
      clearSession();
    }

    throw error;
  }
}

// ==========================================
// REFRESH PROFILE AND PERMISSIONS
// GET /sql/v3/me
// ==========================================

export async function refreshProfile(
  signal: AbortSignal,
) {
  const current = active;

  if (!current) return;

  try {
    const result = await protectedRequest(
      api.me,
      { signal },
    );

    if (
      current !== active ||
      signal.aborted
    ) {
      return;
    }

    const parsed =
      loginResponse.shape.user.safeParse(
        (
          result as {
            user?: unknown;
          } | null
        )?.user,
      );

    if (
      !parsed.success ||
      parsed.data.id !== current.user.id ||
      !parsed.data.is_active
    ) {
      clearSession();
      return;
    }

    if (
      JSON.stringify(current.user) !==
      JSON.stringify(parsed.data)
    ) {
      current.user = parsed.data;

      notify();
    }
  } catch (error) {
    if (
      current === active &&
      error instanceof ApiError &&
      error.status === 403
    ) {
      clearSession();
    } else if (!signal.aborted) {
      throw error;
    }
  }
}