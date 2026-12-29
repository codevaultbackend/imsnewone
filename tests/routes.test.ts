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
  const user = { role: "employee" as const, permissions, is_active: true };
  test("employee permission mask " + mask, () => {
    const expected = modules.filter((k) => permissions[k]);
    const home = expected.length ? modulePath(expected[0]) : employeeRoot;
    assert.deepEqual(enabledModules(user), expected);
    assert.equal(homeFor(user), home);
    for (const k of modules)
      assert.equal(
        workspaceRedirect(user, modulePath(k)),
        permissions[k] ? null : home,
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
