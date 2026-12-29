"use client";
import { useSessionUser } from "@/features/auth/session";
import CompanyWorkspace from "@/features/workspace/CompanyWorkspace";
export default function AdminHome() {
  const user = useSessionUser();
  return user?.is_active && user.role === "super_admin" ? (
    <CompanyWorkspace key={user.id} user={user} />
  ) : null;
}
