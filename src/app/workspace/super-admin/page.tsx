"use client";
import { Suspense } from "react";
import { useSessionUser } from "@/features/auth/session";
import CompanyWorkspace from "@/features/workspace/CompanyWorkspace";
export default function AdminHome() {
  const user = useSessionUser();
  return user?.is_active && user.role === "super_admin" ? (
    <Suspense fallback={<p role="status">Opening company…</p>}>
      <CompanyWorkspace key={user.id} user={user} />
    </Suspense>
  ) : null;
}
