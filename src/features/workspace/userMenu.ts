import {
  LayoutDashboard,
  Boxes,
  FileText,
  PackageCheck,
  ShoppingCart,
  PanelsTopLeft,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  allowedFeatures,
  featureNames,
  modulePath,
  employeeRoot,
  type Feature,
} from "@/features/auth/routes";
import type { IMSUser } from "@/features/auth/contracts";
export function companyName(user: IMSUser) {
  return (
    user.company_name?.trim() ||
    (user.company_id ? "Company " + user.company_id : "Unassigned")
  );
}
const icons = {
  inventory: Boxes,
  rfq: FileText,
  grn: PackageCheck,
  purchase: ShoppingCart,
  sales: PanelsTopLeft,
  reports: ChartNoAxesCombined,
};
export function employeeMenu(user: IMSUser, current?: Feature) {
  return [
    {
      label: "Dashboard",
      href: employeeRoot,
      icon: LayoutDashboard,
      active: !current,
    },
    ...allowedFeatures(user).map((k) => ({
      label: featureNames[k],
      href: modulePath(k),
      icon: icons[k],
      active: k === current,
    })),
  ];
}
