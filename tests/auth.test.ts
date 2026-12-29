import { test } from "node:test";
import assert from "node:assert/strict";
import { canAccess, expiryMs, loginResponse } from "@/features/auth/contracts";
import { ApiError, apiUrl } from "@/lib/ims-http";
import {
  startSession,
  protectedRequest,
  signOut,
} from "@/features/auth/session";
process.env.NEXT_PUBLIC_IMS_API_URL = "https://example.test";
const example = {
  id: 3,
  email: "staff@example.test",
  name: "Test",
  branch_id: 9,
  employee_code: null,
  designation: null,
  company_id: 1,
  is_active: true,
  role: "user" as const,
  permissions: { sales: true, purchase: false, inventory: true },
  branches: [9],
};
function token(exp: number) {
  return (
    "test." +
    Buffer.from(JSON.stringify({ exp })).toString("base64url") +
    ".fixture"
  );
}
test("API paths cannot forward credentials outside the configured API", () => {
  const root = "https://example.test/sql/v3/";
  assert.equal(apiUrl("login", root), root + "login");
  for (const path of [
    "../login",
    "//other.example/test",
    "https://example.test/outside",
    "https://name@example.test/sql/v3/test",
    "%2e%2e/other",
  ])
    assert.throws(() => apiUrl(path, root));
});
test("The server controls branch scope and module flags independently", () => {
  assert.equal(canAccess(example, "sales", 9), true);
  assert.equal(canAccess(example, "sales", 10), false);
  const admin = loginResponse.parse({
    user: {
      ...example,
      role: "super_admin",
      branches: ["ALL"],
      branch_id: null,
    },
    token: "test",
  }).user;
  assert.equal(canAccess(admin, "sales", 10), true);
  assert.equal(canAccess(admin, "purchase", 9), false);
  assert.equal(canAccess({ ...example, is_active: false }, "sales", 9), false);
  assert.equal(
    loginResponse.safeParse({
      user: { ...example, role: "owner" },
      token: "test",
    }).success,
    false,
  );
});
test("Invalid and expired sessions fail closed", async () => {
  assert.equal(expiryMs("bad"), 0);
  assert.throws(() => startSession({ user: example, token: token(1) }));
  assert.throws(() =>
    startSession({
      user: { ...example, is_active: false },
      token: token(9000000000),
    }),
  );
  await assert.rejects(protectedRequest("test"), /Sign in/);
});
test("Protected calls attach a bearer, retain session on 403 and clear on 401", async (t) => {
  const value = token(Math.floor(Date.now() / 1000) + 120);
  startSession({ user: example, token: value });
  t.after(signOut);
  let status = 403;
  const mock = t.mock.method(globalThis, "fetch", async (req: Request) => {
    assert.equal(req.headers.get("authorization"), "Bearer " + value);
    return new Response("{}", { status });
  });
  await assert.rejects(protectedRequest("test"), /Access denied/);
  status = 401;
  await assert.rejects(protectedRequest("test"), /session expired/);
  await assert.rejects(protectedRequest("test"), /Sign in/);
  assert.equal(mock.mock.callCount(), 2);
});

test("IMS adds exactly one version prefix", (t) => {
  const before = process.env.NEXT_PUBLIC_IMS_API_URL;
  t.after(() => {
    process.env.NEXT_PUBLIC_IMS_API_URL = before;
  });
  for (const root of [
    "https://example.test",
    "https://example.test/",
    "https://example.test/sql/v3",
    " https://example.test/sql/v3/ ",
  ]) {
    process.env.NEXT_PUBLIC_IMS_API_URL = root;
    assert.equal(apiUrl("login"), "https://example.test/sql/v3/login");
  }
  for (const invalid of [
    "https://example.test/sql/v3/login",
    "https://example.test/sql/v3/sql/v3",
    "https://a@example.test",
    "https://example.test?key=hidden",
  ]) {
    process.env.NEXT_PUBLIC_IMS_API_URL = invalid;
    assert.throws(
      () => apiUrl("login"),
      (e: unknown) =>
        e instanceof ApiError &&
        e.message.includes("NEXT_PUBLIC_IMS_API_URL") &&
        !e.message.includes("hidden"),
    );
  }
  process.env.NEXT_PUBLIC_IMS_API_URL = "";
  assert.throws(() => apiUrl("login"));
});

import { readReport } from "@/features/workspace/userReport";
test("user report strips disabled features and rejects mismatched scopes", () => {
  const report = {
    success: true,
    user: { id: example.id },
    company: { id: example.company_id, company_name: "Acme" },
    store: { id: 9, name: "Store" },
    permissions: example.permissions,
    dashboard: {
      inventory: { inventory_value: 2584320 },
      sales: { pending_orders: 18 },
    },
  };
  const parse = (value: unknown) => readReport(value, example);
  assert.equal(parse(report).purchase, undefined);
  assert.equal(parse(report).sales?.pending, 18);
  assert.equal(parse(report).inventoryValue, 2584320);
  for (const change of [
    { company: { id: 4, company_name: "X" } },
    { store: { id: 8, name: "X" } },
    { user: { id: 999 } },
    { dashboard: { inventory: { inventory_value: -5 } } },
  ])
    assert.throws(() => parse({ ...report, ...change }));
  for (const other of [
    { ...example, branches: [] },
    { ...example, is_active: false },
    { ...example, role: "super_admin" as const },
  ])
    assert.throws(() => readReport(report, other));
});
