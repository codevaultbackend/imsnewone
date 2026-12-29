"use client";
import { useParams } from "next/navigation";
import { enabledModules } from "@/features/auth/routes";
import { useSessionUser } from "@/features/auth/session";
import EmployeeModule from "@/features/workspace/EmployeeModule";
export default function ModulePage() {
  const user = useSessionUser();
  const params = useParams<{ module: string }>();
  const current =
    user && enabledModules(user).find((key) => key === params.module);
  if (!user || !current) return null;
  return <EmployeeModule key={current} user={user} current={current} />;
}
