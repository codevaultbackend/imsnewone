import { test } from "node:test";

import assert from "node:assert/strict";

import {
  canAccess,
  expiryMs,
  loginResponse,
} from "@/features/auth/contracts";

import { apiUrl } from "@/lib/ims-http";

import {
  startSession,
  protectedRequest,
  signOut,
} from "@/features/auth/session";

process.env.NEXT_PUBLIC_IMS_API_URL =
  "https://example.test";

const example = {
  id: 3,
  email: "staff@example.test",
  name: "Test",
  branch_id: 9,
  employee_code: null,
  designation: null,
  company_id: 1,
  is_active: true,

  role: "employee" as const,

  permissions: {
    sales: true,
    purchase: false,
    inventory: true,
  },

  branches: [9],
};

function token(exp: number) {
  return (
    "test." +
    Buffer.from(
      JSON.stringify({ exp }),
    ).toString("base64url") +
    ".fixture"
  );
}

test("API endpoint validation", () => {
  const root =
    "https://example.test/sql/v3/";

  assert.equal(
    apiUrl("login", root),
    root + "login",
  );

  for (const path of [
    "../login",
    "//other.example/test",
    "https://example.test/outside",
    "https://name@example.test/sql/v3/test",
    "%2e%2e/other",
  ]) {
    assert.throws(() =>
      apiUrl(path, root),
    );
  }
});

test("Role and branch permissions", () => {
  assert.equal(
    canAccess(example, "sales", 9),
    true,
  );

  assert.equal(
    canAccess(example, "sales", 10),
    false,
  );

  const admin = loginResponse.parse({
    user: {
      ...example,
      role: "super_admin",
      branches: ["ALL"],
      branch_id: null,
    },
    token: "test",
  }).user;

  assert.equal(
    canAccess(admin, "sales", 10),
    true,
  );

  assert.equal(
    canAccess(admin, "purchase", 9),
    false,
  );

  assert.equal(
    canAccess(
      {
        ...example,
        is_active: false,
      },
      "sales",
      9,
    ),
    false,
  );

  assert.equal(
    loginResponse.safeParse({
      user: {
        ...example,
        role: "owner",
      },
      token: "test",
    }).success,
    false,
  );
});

test("Invalid and expired sessions", async () => {
  assert.equal(expiryMs("bad"), 0);

  assert.throws(() =>
    startSession({
      user: example,
      token: token(1),
    }),
  );

  assert.throws(() =>
    startSession({
      user: {
        ...example,
        is_active: false,
      },
      token: token(9000000000),
    }),
  );

  await assert.rejects(
    protectedRequest("test"),
    /Sign in/,
  );
});

test("Bearer token and authorization errors", async (t) => {
  const value = token(
    Math.floor(Date.now() / 1000) + 120,
  );

  startSession({
    user: example,
    token: value,
  });

  t.after(signOut);

  let status = 403;

  const mock = t.mock.method(
    globalThis,
    "fetch",
    async (req: Request) => {
      assert.equal(
        req.headers.get("authorization"),
        "Bearer " + value,
      );

      return new Response("{}", {
        status,
      });
    },
  );

  await assert.rejects(
    protectedRequest("test"),
    /Access denied/,
  );

  status = 401;

  await assert.rejects(
    protectedRequest("test"),
    /session expired/,
  );

  await assert.rejects(
    protectedRequest("test"),
    /Sign in/,
  );

  assert.equal(
    mock.mock.callCount(),
    2,
  );
});

test("IMS adds exactly one API prefix", (t) => {
  const before =
    process.env.NEXT_PUBLIC_IMS_API_URL;

  t.after(() => {
    if (before === undefined) {
      delete process.env.NEXT_PUBLIC_IMS_API_URL;
    } else {
      process.env.NEXT_PUBLIC_IMS_API_URL =
        before;
    }
  });

  for (const root of [
    "https://example.test",
    "https://example.test/",
  ]) {
    process.env.NEXT_PUBLIC_IMS_API_URL =
      root;

    assert.equal(
      apiUrl("login"),
      "https://example.test/sql/v3/login",
    );
  }

  process.env.NEXT_PUBLIC_IMS_API_URL =
    "https://example.test/sql/v3/";

  assert.throws(() => apiUrl("login"));

  process.env.NEXT_PUBLIC_IMS_API_URL = "";

  assert.throws(() => apiUrl("login"));
});