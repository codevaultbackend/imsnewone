"use client";
import Shell from "@/components/workspace/Shell";
import { useSessionUser } from "@/features/auth/session";
import { enabledModules } from "@/features/auth/routes";
export default function NoModules() {
  const user = useSessionUser();
  if (!user || user.role !== "employee" || enabledModules(user).length)
    return null;
  return (
    <Shell user={user} title="My workspace" items={[]}>
      <section className="rounded-2xl border border-stroke bg-white p-5">
        <h1>No modules assigned</h1>
        <p>Contact your administrator to request access.</p>
      </section>
    </Shell>
  );
}
