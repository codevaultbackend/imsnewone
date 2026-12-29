"use client";
import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSessionUser } from "@/features/auth/session";
import {
  canAccess,
  type Permission,
  type IMSUser,
} from "@/features/auth/contracts";

export default function RequireSession({
  children,
  role,
  permission,
  branch,
}: {
  children: ReactNode;
  role?: IMSUser["role"];
  permission?: Permission;
  branch?: number;
}) {
  const user = useSessionUser();
  const router = useRouter();
  useEffect(() => {
    if (user === null) router.replace("/login");
  }, [user, router]);
  if (!user)
    return (
      <main className="p-10" role="status">
        Checking session…
      </main>
    );
  if (
    (role && role !== user.role) ||
    (permission && !canAccess(user, permission, branch)) ||
    (branch !== undefined &&
      (!Number.isSafeInteger(branch) ||
        branch <= 0 ||
        (!user.branches.includes("ALL") && !user.branches.includes(branch))))
  )
    return (
      <main className="p-10" role="alert">
        You do not have access to this page.
      </main>
    );
  return children;
}
