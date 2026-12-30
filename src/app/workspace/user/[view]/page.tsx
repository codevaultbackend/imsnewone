"use client";

import Sales from "@/features/sales/Sales";
import Procurement from "@/features/purchase/Procurement";
import { useParams } from "next/navigation";
import { useSessionUser } from "@/features/auth/session";
import { allowedFeatures } from "@/features/auth/routes";
import EmployeeDashboard from "@/features/workspace/EmployeeDashboard";
import Inventory from "@/features/inventory/Inventory";
import EmployeeModule from "@/features/workspace/EmployeeModule";
export default function UserView() {
  const user = useSessionUser();
  const { view } = useParams<{ view: string }>();
  if (!user?.is_active || user.role !== "user") return null;
  const current = allowedFeatures(user).find((x) => x === view);
  if (view !== "dashboard" && !current)
    return <p role="alert">Access denied.</p>;
  const key = JSON.stringify([
    user.id,
    user.company_id,
    user.branch_id,
    user.branches,
    user.permissions,
    view,
  ]);
  if (current === "rfq" || current === "grn" || current === "purchase")
    return <Procurement key={key} user={user} view={current} />;
  if (current === "sales") return <Sales key={key} user={user} />;
  if (current === "inventory") return <Inventory key={key} user={user} />;
  return current && current !== "reports" ? (
    <EmployeeModule key={key} user={user} current={current} />
  ) : (
    <EmployeeDashboard key={key} user={user} reports={current === "reports"} />
  );
}
