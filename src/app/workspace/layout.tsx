"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { refreshProfile, useSessionUser } from "@/features/auth/session";
import { workspaceRedirect } from "@/features/auth/routes";

import { useDemo, demoMode } from "@/features/auth/demo";
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const allowed = useDemo(),
    router = useRouter(),
    path = usePathname();
  useEffect(() => {
    if (!demoMode || allowed === undefined) return;
    if (!allowed) router.replace("/login");
    else if (path !== "/workspace/super-admin")
      router.replace("/workspace/super-admin");
  }, [allowed, path, router]);
  if (!demoMode) return <LiveWorkspace>{children}</LiveWorkspace>;
  return allowed && path === "/workspace/super-admin" ? children : null;
}
function LiveWorkspace({ children }: { children: ReactNode }) {
  const user = useSessionUser();
  const [failed, setFailed] = useState(false);
  const uid = user?.id;
  useEffect(() => {
    if (!uid) return;
    let controller: AbortController | undefined;
    const refresh = () => {
      if (document.hidden || controller) return;
      controller = new AbortController();
      const { signal } = controller;
      refreshProfile(signal)
        .then(() => {
          if (!signal.aborted) setFailed(false);
        })
        .catch(() => {
          if (!signal.aborted) setFailed(true);
        })
        .finally(() => {
          controller = undefined;
        });
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller?.abort();
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [uid]);
  const router = useRouter();
  const section = usePathname();
  const target =
    user === undefined
      ? null
      : user === null
        ? "/login"
        : workspaceRedirect(user, section);

  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  if (!user || target) {
    return (
      <main className="p-10 text-body" role="status">
        Opening workspace…
      </main>
    );
  }
  return (
    <>
      {failed && (
        <p className="rounded-lg bg-red-50 p-3 text-danger" role="alert">
          Could not refresh permissions. Retrying automatically.
        </p>
      )}
      {children}
    </>
  );
}
