import assert from "node:assert/strict";
import test from "node:test";
import {
  canConvert,
  canEdit,
  conversion,
  receipt,
  money,
  preview,
  scoped,
  store,
  uuid,
} from "../src/features/purchase/api";
import { createBody } from "../src/features/rfq/service";
import type { IMSUser } from "../src/features/auth/contracts";
import { requests, linesToItems, blank } from "../src/features/rfq/model";
const user = {
  id: 3,
  role: "user",
  is_active: true,
  company_id: 4,
  branch_id: 7,
  branches: [7],
  permissions: { purchase: true },
} as IMSUser;
const inventory = {
  ...user,
  permissions: { sales: false, purchase: false, inventory: true },
};
const data = preview.parse({
  rfqId: crypto.randomUUID(),
  rfqNumber: "R1",
  companyId: 4,
  branchId: 7,
  items: [
    {
      rfqItemId: crypto.randomUUID(),
      itemCode: "001",
      materialDescription: "Cable",
      uom: "MTR",
      requiredQuantity: 100,
      availableQuantity: 60,
      reservedQuantity: 20,
      previouslyReceivedQuantity: 20,
    },
  ],
});
const grn = {
  approvalStatus: "approved",
  actions: { canConvertToPurchase: true },
  inventoryPosted: true,
  purchaseStatus: "not_converted",
  supplierName: "Vendor",
  items: [{ unitPrice: "59.00", gstPercent: "0" }],
};
function form() {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    invoiceNumber: "INV1",
    receivingDate: "2026-12-01",
    received0: "60",
    accepted0: "55",
    category0: "Electrical",
    price0: "500.50",
    gst0: "18",
  }))
    f.set(k, v);
  return f;
}
test("Store access is bound to the employee's active branch", () => {
  assert.equal(store(user), "companies/4/stores/7/");
  assert.throws(() => store({ ...user, branches: [8] }));
  assert.throws(() => scoped(user, { companyId: 5 }));
  assert.throws(() => scoped(user, { branchId: 9 }));
  assert.throws(() => uuid("GRN-1001"));
});
test("Only the pending creator may edit before receiving", () => {
  const d = {
    approvalStatus: "pending",
    status: "pending",
    createdBy: "3",
    items: [{ receivedQuantity: 0 }],
  };
  assert.equal(canEdit(user, d), true);
  for (const other of [
    { ...d, createdBy: "4" },
    { ...d, approvalStatus: "approved" },
    { ...d, items: [{ receivedQuantity: 1 }] },
  ])
    assert.equal(canEdit(user, other), false);
  assert.equal(canEdit(inventory, d), false);
});
test("Server generates RFQ identifiers and receiving state", () => {
  const items = linesToItems([
    {
      ...blank(),
      name: "Cable",
      code: "001",
      qty: "10",
      unit: "MTR",
      brand: "Test",
      family: "Cable",
      hsnCode: "8544",
    },
  ]);
  const body = createBody(
    requests(
      {
        companyName: "A",
        deliveryAddress: "B",
        rfqDate: "2026-01-01",
        requiredBy: "2026-02-01",
        items,
      },
      [],
    )[0],
  );
  assert.equal("rfqNumber" in body, false);
  assert.equal("itemId" in body.items[0], false);
  assert.equal("receivedQuantity" in body.items[0], false);
  assert.equal(body.items[0].hsnCode, "8544");
});
test("Receipt respects available quantity and uses stable server item identity", () => {
  const f = form(),
    id = crypto.randomUUID(),
    r = receipt(data, f, id);
  assert.deepEqual(receipt(data, f, id), r);
  assert.equal(r.items[0].quantity, 55);
  assert.equal(r.items[0].unitPrice, "500.50");
  assert.equal(r.items[0].rfqItemId, data.items[0].rfqItemId);
  assert.equal("grandTotal" in r, false);
});
test("Excess quantities, invalid tax, missing category and price are blocked", () => {
  for (const [key, value] of Object.entries({
    received0: "61",
    accepted0: "60.1",
    category0: " ",
    price0: "-1",
    gst0: "101",
    invoiceNumber: "",
  })) {
    const f = form();
    f.set(key, value);
    assert.throws(() => receipt(data, f, crypto.randomUUID()));
  }
});
test("Purchase conversion respects capability and inventory posting", () => {
  assert.equal(canConvert(user, grn), true);
  assert.equal(canConvert(inventory, grn), false);
  assert.equal(canConvert(user, { ...grn, actions: {} }), false);
  for (const invalid of [
    { ...grn, inventoryPosted: false },
    { ...grn, purchaseStatus: "converted" },
    { ...grn, items: [] },
  ])
    assert.throws(() => conversion(invalid, "2020-01-01", "ABC"));
});
test("GSTIN conversion omits code and rejects future invoice dates", () => {
  const d = "2020-01-01";
  assert.deepEqual(conversion({ ...grn, supplierGstin: "GST" }, d, ""), {
    invoiceDate: d,
  });
  assert.deepEqual(conversion(grn, d, "A"), {
    invoiceDate: d,
    supplierCode: "A",
  });
  assert.throws(() => conversion(grn, d, ""));
  assert.throws(() => conversion(grn, "2999-01-01", "ABC"));
});
test("INR formatting preserves decimal strings and unknowns", () => {
  assert.equal(money("2600000.00"), "₹26,00,000");
  assert.equal(money("9007199254740993.01"), "₹9,00,71,99,25,47,40,993.01");
  assert.equal(money(null), "—");
});
