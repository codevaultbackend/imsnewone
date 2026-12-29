"use client";
import { useSyncExternalStore } from "react";
export const demoMode = process.env.NEXT_PUBLIC_IMS_DEMO !== "false";
export const demoEmail = "admin@ims.test";
export const demoPassword = "Demo@123";
const key = "ims.demo.signedIn";
export function demoAccess(active: boolean) {
  if (active) sessionStorage.setItem(key, "1");
  else sessionStorage.removeItem(key);
  window.dispatchEvent(new Event(key));
}
function watch(cb: () => void) {
  window.addEventListener(key, cb);
  return () => window.removeEventListener(key, cb);
}
export function useDemo() {
  return useSyncExternalStore(
    watch,
    () => demoMode && sessionStorage.getItem(key) === "1",
    () => undefined,
  );
}
