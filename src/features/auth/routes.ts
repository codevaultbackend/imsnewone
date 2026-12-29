import type { IMSUser, Permission } from "./contracts";
type Account = Pick<IMSUser, "role" | "permissions" | "is_active">;
export const modules = [
  "sales",
  "purchase",
  "inventory",
] as const satisfies readonly Permission[];
export const labels: Record<Permission, string> = {
  sales: "Sales",
  purchase: "Purchase",
  inventory: "Inventory",
};
export const adminHome = "/workspace/super-admin";
export const employeeRoot = "/workspace/employee";
export const modulePath = (key: Permission) => employeeRoot + "/" + key;
export function enabledModules(user: Account) {
  return user.is_active && user.role === "employee"
    ? modules.filter((key) => user.permissions[key] === true)
    : [];
}
export function homeFor(user: Account) {
  if (!user.is_active) return "/login";
  if (user.role === "super_admin") return adminHome;
  if (user.role !== "employee") return "/login";
  const first = enabledModules(user)[0];
  return first ? modulePath(first) : employeeRoot;
}
export function workspaceRedirect(user: Account, pathname: string) {
  const home = homeFor(user);
  const path = pathname.replace(/\/+$/, "");
  if (home === "/login") return home;
  if (path === home) return null;
  return enabledModules(user).some((key) => modulePath(key) === path)
    ? null
    : home;
}
