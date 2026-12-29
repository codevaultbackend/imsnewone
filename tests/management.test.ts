import test from "node:test";

import assert from "node:assert/strict";

import {
  storePath,
  createEmployeePath,
  permissionPath,
  companyPath,
  profilePath,
  staffPath,
  passwordOk,
  detail,
  companies,
  stores,
} from "@/features/workspace/management";

test("Management IDs and nested URLs", () => {
  assert.equal(
    storePath(3),
    "companies/3/stores",
  );

  assert.equal(
    staffPath(12),
    "stores/12/employees",
  );

  assert.equal(
    profilePath(12, 42),
    "stores/12/employees/42",
  );

  for (const n of [
    0,
    -1,
    1.5,
    2147483648,
  ]) {
    assert.throws(() => staffPath(n));
  }
});

test("V3 response validation", () => {
  assert.deepEqual(
    companies.parse({
      companies: [],
    }).companies,
    [],
  );

  assert.deepEqual(
    stores.parse({
      stores: [],
    }).stores,
    [],
  );

  const employee = {
    id: 42,
    branch_id: 12,
    name: "Test",
    email: "test@example.test",
    is_active: true,

    permissions: {
      sales: false,
      purchase: true,
      inventory: false,
    },
  };

  assert.equal(
    detail.parse({
      employee,
    }).employee.permissions.purchase,
    true,
  );

  assert.throws(() =>
    detail.parse({
      employee: {
        ...employee,
        permissions: {
          sales: "false",
        },
      },
    }),
  );
});

test("Employee password validation", () => {
  assert.equal(
    passwordOk("a".repeat(11)),
    false,
  );

  assert.equal(
    passwordOk("a".repeat(72)),
    true,
  );

  assert.equal(
    passwordOk("🙂".repeat(19)),
    false,
  );
});

test("Management endpoints", () => {
  assert.equal(
    companyPath(),
    "companies",
  );

  assert.equal(
    createEmployeePath(3, 12),
    "companies/3/stores/12/employees",
  );

  assert.equal(
    permissionPath(12, 42),
    "stores/12/employees/42/permissions",
  );

  assert.throws(() =>
    createEmployeePath(3, 0),
  );
});