import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminHome,
  employeeRoot,
  homeFor,
  workspaceRedirect,
  enabledModules,
  modules,
  modulePath,
} from "@/features/auth/routes";
for (let mask = 0; mask < 8; mask++) {
  const permissions = {
    sales: Boolean(mask & 1),
    purchase: Boolean(mask & 2),
    inventory: Boolean(mask & 4),
  };
  const user = { role: "user" as const, permissions, is_active: true };
  test("employee permission mask " + mask, () => {
    const expected = modules.filter((k) => permissions[k]);
    const home = employeeRoot;
    assert.deepEqual(enabledModules(user), expected);
    assert.equal(homeFor(user), home);
    for (const k of modules)
      assert.equal(
        workspaceRedirect(user, modulePath(k)),
        permissions[k] || (k === "purchase" && permissions.inventory)
          ? null
          : home,
      );
    for (const path of ["/workspace", adminHome, employeeRoot + "/unknown"])
      assert.equal(workspaceRedirect(user, path), home);
    assert.equal(workspaceRedirect(user, home), null);
    assert.equal(homeFor({ ...user, is_active: false }), "/login");
  });
  test("admin role priority " + mask, () => {
    const admin = { ...user, role: "super_admin" as const };
    assert.equal(homeFor(admin), adminHome);
    assert.equal(workspaceRedirect(admin, adminHome), null);
    assert.deepEqual(enabledModules(admin), []);
    for (const key of modules)
      assert.equal(workspaceRedirect(admin, modulePath(key)), adminHome);
  });
}
import { companyUrl, loginTarget } from "@/features/auth/routes";
test("scoped admin links and safe return paths", () => {
  const user = {
    role: "super_admin" as const,
    is_active: true,
    permissions: { sales: false, purchase: false, inventory: false },
  };
  for (const view of [0, 1, 2]) {
    const link = companyUrl(13, view, 5);
    assert.equal(loginTarget(user, link), link);
    assert.equal(loginTarget({ ...user, role: "user" }, link), employeeRoot);
  }
  for (const invalid of [
    "//external.test",
    "/workspace/super-admin/0/stores",
    "/workspace/super-admin/1/unknown",
    "/workspace/employee/sales",
  ])
    assert.equal(loginTarget(user, invalid), adminHome);
});
import { allowedFeatures } from "@/features/auth/routes";
import { loginResponse } from "@/features/auth/contracts";
for (let i = 0; i < 8; i++)
  test("user sidebar and URL policy " + i, () => {
    const p = { sales: !!(i & 1), purchase: !!(i & 2), inventory: !!(i & 4) };
    const u = { role: "user" as const, is_active: true, permissions: p };
    const list = allowedFeatures(u);
    assert.equal(list.includes("grn"), p.inventory || p.purchase);
    assert.equal(list.includes("rfq"), p.purchase || p.sales);
    assert.equal(list.includes("reports"), !!i);
    assert.equal(homeFor(u), "/workspace/user/dashboard");
    assert.equal(loginTarget(u, "/workspace/employee/sales"), employeeRoot);
    assert.equal(loginTarget(u, "/workspace/user?view=purchase"), employeeRoot);
    for (const role of ["employee", "user"]) {
      const parsed = loginResponse.shape.user.parse({
        ...u,
        id: 1,
        name: "Test",
        email: "test@example.com",
        branch_id: 2,
        company_id: 1,
        employee_code: null,
        designation: null,
        branches: [2],
        role,
      });
      assert.equal(parsed.role, "user");
      assert.deepEqual(allowedFeatures(parsed), list);
    }
    for (const feature of list)
      assert.equal(workspaceRedirect(u, modulePath(feature)), null);
    assert.equal(
      workspaceRedirect(u, "/workspace/employee/sales"),
      employeeRoot,
    );
  });
