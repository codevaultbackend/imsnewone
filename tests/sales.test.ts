import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  blank,
  make,
  money,
  params,
  total,
  verify,
  scopeFor,
  fromAPI,
  dashboard,
  ledger,
} from "@/features/sales/model";
import { loginResponse } from "@/features/auth/contracts";
import { workspaceRedirect } from "@/features/auth/routes";
const employee = loginResponse.shape.user.parse({
  id: 3,
  name: "Test",
  email: "test@example.com",
  role: "employee",
  company_id: 7,
  branch_id: 2,
  is_active: true,
  branches: [2],
  permissions: { sales: true, inventory: false, purchase: false },
  employee_code: null,
  designation: null,
});
const admin = { ...employee, role: "super_admin" as const };
const sample = dashboard.parse({
  success: true,
  scope: { type: "branch", company_id: 7, branch_id: 2 },
  summary: {
    total_customers: 1,
    active_sales_orders: 1,
    sales_returns: null,
    pending_quotations: 0,
  },
  pagination: { page: 1, total: 1, totalPages: 1 },
  customers: [
    {
      client_id: 1,
      customer_name: "Test",
      company_id: 7,
      branch_id: 2,
      total_sales_orders: 1,
      total_order_value: "200.50",
      pending_value: 0,
      total_invoiced: 1,
      action_required_count: 1,
      sales_orders: [
        {
          id: 12,
          so_number: "SO-12",
          value: 200.5,
          date: null,
          status: "confirmed",
          pending_packing_items: 2,
          pending_dispatch_items: 0,
          action_required: true,
        },
      ],
    },
  ],
});
test("Sales routing and mutually exclusive scope", () => {
  assert.equal(workspaceRedirect(employee, "/workspace/user/sales"), null);
  assert.equal(
    workspaceRedirect(admin, "/workspace/super-admin/7/sales"),
    null,
  );
  assert.equal(params(scopeFor(employee)).toString(), "");
  assert.equal(params(scopeFor(admin, { id: 7 })).toString(), "company_id=7");
  assert.equal(
    params(scopeFor(admin, { id: 7, branch: 2 })).toString(),
    "branch_id=2",
  );
  assert.throws(() => scopeFor(admin));
  assert.throws(() => scopeFor(employee, { id: 7 }));
  assert.throws(() => scopeFor({ ...employee, branch_id: null }));
  assert.throws(() =>
    scopeFor({
      ...employee,
      permissions: { ...employee.permissions, sales: false },
    }),
  );
});
test("Reject out-of-scope records and preserve zero and null", () => {
  const s = scopeFor(employee);
  assert.equal(verify(sample, s).summary.sales_returns, null);
  assert.equal(money(null), "N/A");
  assert.equal(money(0), "₹0");
  assert.equal(money(2600000), "₹26,00,000");
  assert.throws(() => verify(sample, { ...s, branch: 8 }));
  assert.throws(() =>
    verify(
      { ...sample, customers: [{ ...sample.customers[0], company_id: 8 }] },
      s,
    ),
  );
});
test("Packing eligibility uses order state, quantity and action flag", () => {
  const c = sample.customers[0];
  assert.ok(fromAPI(c).orders[0].packable);
  for (const change of [
    { status: "cancelled" },
    { status: "on_hold" },
    { pending_packing_items: 0 },
    { action_required: false },
  ])
    assert.equal(
      fromAPI({ ...c, sales_orders: [{ ...c.sales_orders[0], ...change }] })
        .orders[0].packable,
      false,
    );
});
const lines = [{ name: "Pack", rate: 100.25, qty: 2, tax: 18 }];
test("Quotation through return keeps order ID and prevents premature dispatch", () => {
  assert.equal(total(lines), 236.59);
  const qt = make("QT", blank, lines);
  const so = advance(qt, "SO", "");
  const pl = advance(so, "PL", "");
  assert.throws(() => advance(pl, "DC", ""));
  assert.throws(() => advance(so, "PL", "", []));
  assert.throws(() => advance(so, "PL", "", [{ ...lines[0], qty: 0 }]));
  const dc = advance({ ...pl, status: "approved" }, "DC", "Truck");
  const inv = advance(dc, "INV", "");
  const rt = advance(inv, "RT", "Damaged");
  for (const d of [pl, dc, inv, rt]) assert.equal(d.orderId, so.id);
  assert.ok(
    ledger.safeParse({ clients: [], records: [qt, so, pl, dc, inv, rt] })
      .success,
  );
});
