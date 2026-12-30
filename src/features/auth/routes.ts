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
export const userRoot = "/workspace/user";
export const employeeRoot = userRoot + "/dashboard";
export const views = ["dashboard", "stores", "employees", "sales"] as const;
export const featureNames = {
  inventory: "Inventory",
  rfq: "RFQ",
  grn: "GRN",
  purchase: "Purchase",
  sales: "Sales",
  reports: "Reports",
} as const;
export type Feature = keyof typeof featureNames;
export const modulePath = (key: Feature) => userRoot + "/" + key;
export function allowedFeatures(user: Account): Feature[] {
  const enabled = new Set(enabledModules(user));
  const result: Feature[] = [];
  if (enabled.has("inventory")) result.push("inventory");
  if (enabled.has("purchase") || enabled.has("sales")) result.push("rfq");
  if (enabled.has("purchase") || enabled.has("inventory")) result.push("grn");
  if (enabled.has("purchase") || enabled.has("inventory"))
    result.push("purchase");
  if (enabled.has("sales")) result.push("sales");
  if (enabled.size) result.push("reports");
  return result;
}
export function companyUrl(cid: number, view = 0, bid?: number) {
  const path = adminHome + "/" + cid + "/" + views[view];
  return bid && view ? path + "?store=" + bid : path;
}
export function enabledModules(user: Account) {
  return user.is_active && user.role === "user"
    ? modules.filter((k) => user.permissions[k] === true)
    : [];
}
export function homeFor(user: Account) {
  if (!user.is_active) return "/login";
  return user.role === "super_admin"
    ? adminHome
    : user.role === "user"
      ? employeeRoot
      : "/login";
}
export function workspaceRedirect(user: Account, pathname: string) {
  const home = homeFor(user);
  if (home === "/login") return home;
  const path = pathname.replace(/\/+$/, "");
  if (path === home) return null;
  if (user.role === "user" && path === userRoot) return null;
  if (user.role === "super_admin") {
    const [, id, view] =
      /^\/workspace\/super-admin\/([1-9]\d{0,9})\/([a-z]+)$/.exec(path) ?? [];
    return Number(id) <= 2147483647 && views.some((v) => v === view)
      ? null
      : home;
  }
  return allowedFeatures(user).some((k) => modulePath(k) === path)
    ? null
    : home;
}
export function loginTarget(user: Account, next: string | null) {
  if (user.role !== "super_admin") return homeFor(user);
  if (
    !next ||
    !/^\/workspace\/[a-z0-9/-]+(?:\?store=[1-9]\d{0,9})?$/.test(next)
  )
    return homeFor(user);
  return workspaceRedirect(user, next.split("?")[0]) ?? next;
}
