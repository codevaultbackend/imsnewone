import test from "node:test";
import assert from "node:assert/strict";
import { displayValue, value } from "../src/features/inventory/api";
import { productPayload } from "../src/features/inventory/products";
import { parseRegister } from "../src/features/sales/registerModel";
import { parseDocuments } from "../src/features/sales/documents";
import { dateLabel } from "../src/features/sales/model";
test("HSN and size prefer explicit fields and do not write parsed dimensions", () => {
  const row = { hsn: "001234", item_name: "Wire 2.5 Sqmm (67 Mtr)" };
  assert.equal(displayValue(row, "hsn_code"), "001234");
  assert.equal(displayValue(row, "size"), "2.5");
  assert.equal(displayValue({ ...row, size: 4 }, "size"), "4");
  assert.equal(value(row, "size"), "");
  assert.equal(displayValue({ item_name: "Cable 67 Mtr" }, "size"), "");
});
test("product rows use multipart names and retain zeroes", () => {
  const f = new FormData();
  f.set("hsn_code", "012345");
  f.set("size", "2.5");
  f.set("product_name", " Wire ");
  assert.deepEqual(Object.fromEntries(productPayload(f)), {
    hsnCode: "012345",
    size: "2.5",
    productName: "Wire",
  });
});
test("pending PL sample without optional reject flag", () => {
  const record = {
    id: 25,
    packing_number: "PL-3-0025",
    sales_order_id: 15,
    so_number: "SO-3-0015",
    branch_id: 3,
    client_id: 12,
    customer_name: "XYZ",
    total_packages: 2,
    total_products: "1",
    status: "packed",
    approval_state: "pending_approval",
    can_approve: true,
    created_at: "2026-12-30",
  };
  const response = {
    success: true,
    pagination: { page: 1, limit: 20, totalPages: 1, total: 1 },
    packing_lists: [record],
  };
  assert.equal(
    parseRegister(response, "PL", { admin: true, company: 1, branch: 3 }, 1)
      .rows.length,
    1,
  );
  assert.throws(() =>
    parseRegister(response, "PL", { admin: true, company: 1, branch: 2 }, 1),
  );
});
test("DC uses PL id, challan date and IST calendar day", () => {
  const result = parseDocuments(
    {
      success: true,
      sales_order: {
        id: 25,
        branch_id: 3,
        so_number: "SO-25",
        customer_name: "ABC",
        status: "confirmed",
      },
      packing_lists: [],
      invoices: [],
      delivery_challans: [
        {
          id: 17,
          packing_list_id: 18,
          created_at: "2026-12-30T20:00:00Z",
          status: "delivered",
          challan_date: "2026-12-31",
        },
      ],
    },
    { company: 1, branch: 3, admin: false },
    "DC",
    "25",
    1,
  );
  assert.equal(result.rows[0].packing_list_id, 18);
  assert.equal(result.rows[0].challan_date, "2026-12-31");
  assert.equal(dateLabel(result.rows[0].created_at), "31 Dec 2026");
});
