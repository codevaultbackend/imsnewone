import { test } from "node:test";
import assert from "node:assert/strict";
import { packable, parseRegister } from "@/features/sales/registerModel";
import { stock } from "@/features/sales/operations";
const scope = { company: 1, branch: 3, admin: false };
const r = {
  id: 15,
  client_id: 10,
  branch_id: 3,
  customer_name: "Example",
  created_at: "2026-12-26",
  so_number: "SO-15",
  total_products: "4",
  pending_packing_items: "1",
  total_packing_lists: "1",
  total_amount: "100.50",
  status: "partially_packed",
};
const response = {
  success: true,
  pagination: { page: 1, total: 1, totalPages: 1, limit: 20 },
  orders: [r],
};
test("Partial order can both create and view packing lists", () => {
  const row = parseRegister(response, "SO", scope, 1).rows[0];
  assert.ok("total_amount" in row);
  assert.equal(row.total_amount, 100.5);
  assert.equal(row.total_packing_lists, 1);
  assert.ok(packable(row));
  assert.ok(!packable({ ...row, status: "cancelled" }));
  assert.ok(!packable({ ...row, pending_packing_items: 0 }));
});
test("Reject cross-branch, missing and out-of-sequence results", () => {
  assert.throws(() =>
    parseRegister(response, "SO", { ...scope, branch: 2 }, 1),
  );
  assert.throws(() => parseRegister(response, "PL", scope, 1));
  assert.throws(() => parseRegister(response, "SO", scope, 2));
});
test("PL action flags retain false and approval label differs from lifecycle", () => {
  const row = parseRegister(
    {
      ...response,
      packing_lists: [
        {
          ...r,
          company_id: 1,
          packing_number: "PL-1",
          sales_order_id: 15,
          status: "packed",
          status_label: "Pending Approval",
          can_view_pl: true,
          can_download_pl: false,
          total_packages: 2,
        },
      ],
    },
    "PL",
    scope,
    1,
  ).rows[0];
  assert.ok("packing_number" in row);
  assert.equal(row.can_download_pl, false);
  assert.equal(row.status_label, "Pending Approval");
});
test("Use sales unit price before rate and preserve GST zero", () => {
  const item = stock({
    stock_id: 1,
    unit_price: "120",
    rate: 110,
    gst_percent: 0,
  });
  assert.equal(item?.rate, 120);
  assert.equal(item?.tax, 0);
});
