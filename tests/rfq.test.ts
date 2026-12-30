import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  emptyVendor,
  linesToItems,
  materials,
  parseList,
  requests,
  spreadsheet,
  state,
  totals,
  type Row,
} from "../src/features/rfq/model";
import type { IMSUser } from "../src/features/auth/contracts";
const line = {
  ...blank(),
  name: "Wire",
  unit: "Meter",
  qty: "2.5",
  code: "W001",
  spec: "Copper",
};
const items = linesToItems([line, blank()]);
const base = {
  companyName: "Test",
  deliveryAddress: "Store",
  rfqDate: "2026-12-29",
  requiredBy: "2027-01-04",
  items,
};
const record: Row = {
  id: crypto.randomUUID(),
  rfqNumber: "RFQ-1",
  branchId: "1",
  companyId: "5",
  approvalStatus: "approved",
  status: "pending",
  items,
};
test("Ignore untouched rows and submit numeric quantities", () => {
  assert.deepEqual(items, [
    {
      itemCode: "W001",
      itemId: line.id,
      quantity: 2.5,
      receivedQuantity: 0,
      uom: "Meter",
      materialDescription: "Wire — Copper",
    },
  ]);
});
test("Invalid material, duplicate ID and over-receipt", () => {
  for (const qty of ["0", "-2", "NaN", "Infinity", "", "1.0001"])
    assert.throws(() => linesToItems([{ ...line, qty }]));
  assert.throws(() => linesToItems([line, line]));
  assert.throws(() => materials.parse([{ ...items[0], receivedQuantity: 4 }]));
  assert.throws(() => linesToItems([blank()]));
});
test("Validate Excel columns and values before changing the draft", () => {
  const data = spreadsheet([
    ["Unit", "Item Name", "Required Qty.", "Item Code"],
    ["Box", "Wire", 4, "B"],
  ]);
  assert.equal(data[0].qty, "4");
  assert.throws(() => spreadsheet([["Item Name"], ["Wire"]]));
  assert.throws(() =>
    spreadsheet([
      ["Unit", "Item Name", "Required Qty"],
      ["Box", "Wire", -2],
    ]),
  );
});
test("Quantity summaries separate different units", () => {
  assert.equal(
    totals([...items, { ...items[0], uom: "Kg" }]),
    "2.5 meter · 2.5 kg",
  );
});
test("Vendor optional, address and dates required", () => {
  assert.equal(requests(base, []).length, 1);
  assert.throws(() => requests({ ...base, deliveryAddress: "  " }, []));
  assert.throws(() => requests({ ...base, requiredBy: "2026-12-28" }, []));
});
test("Supplier RFQs have server-assigned numbers and isolated details", () => {
  const [a, b] = requests(base, [
    { ...emptyVendor, name: "One", email: "one@example.com", po: "123" },
    { ...emptyVendor, name: "Two" },
  ]);
  assert.equal(a.rfqNumber, "");
  assert.equal(a.referenceNumber, "123");
  assert.equal(b.remarks, undefined);
});
test("List unwraps envelopes and excludes inaccessible records", () => {
  const u = {
    role: "user",
    company_id: 5,
    branches: [1],
    is_active: true,
  } as IMSUser;
  assert.deepEqual(
    parseList(
      {
        data: {
          rows: [
            record,
            { ...record, companyId: 6 },
            { ...record, branchId: 2 },
            { ...record, branchId: null },
          ],
        },
      },
      u,
    ),
    [record],
  );
  assert.throws(() => parseList({ success: false }, u));
});
test("Approval takes priority over receipt state", () => {
  assert.equal(state(record), "Approved");
  assert.equal(state({ ...record, status: "completed" }), "GRN filled");
  assert.equal(state({ ...record, status: "partially_received" }), "Partial");
  assert.equal(
    state({ ...record, status: "completed", approvalStatus: "rejected" }),
    "Rejected",
  );
});
