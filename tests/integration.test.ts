import { test } from "node:test";
import assert from "node:assert/strict";
import { attach, lifecycle } from "@/features/purchase/lifecycle";
import { payload, parsePreview, stock } from "@/features/sales/operations";
import { documentPath, parseDocuments } from "@/features/sales/documents";
import { blank } from "@/features/sales/model";
const rfq = {
  id: "r1",
  rfqNumber: "RF-1",
  approvalStatus: "approved",
  receivingStatus: "pending",
  actions: { canConvertToGRN: true },
};
const receipt = {
  id: "g1",
  rfqId: "r1",
  approvalStatus: "approved",
  purchaseStatus: "not_converted",
};
test("Approved RFQ permits receipt only when allowed", () => {
  assert.equal(lifecycle(rfq).fill, true);
  assert.equal(
    lifecycle({ ...rfq, actions: { canConvertToGRN: false } }).fill,
    false,
  );
  assert.equal(lifecycle({ ...rfq, approvalStatus: "pending" }).fill, false);
});
test("GRN submission supersedes a stale RFQ action", () => {
  const stage = lifecycle(
    attach([rfq], [{ ...receipt, approvalStatus: "pending" }])[0],
  );
  assert.equal(stage.label, "GRN pending");
  assert.equal(stage.fill, false);
});
test("Full receipt and purchase are separate events", () => {
  assert.equal(
    lifecycle({ ...rfq, receivingStatus: "completed" }).label,
    "GRN filled",
  );
  assert.equal(
    lifecycle(attach([rfq], [{ ...receipt, purchaseStatus: "converted" }])[0])
      .label,
    "Purchased",
  );
});
test("Multiple receipts cannot falsely mark a partial purchase complete", () => {
  const r = attach(
    [{ ...rfq, receivingStatus: "partially_received" }],
    [receipt, { ...receipt, id: "g2", purchaseStatus: "converted" }],
  )[0];
  assert.equal(lifecycle(r).label, "Partially received");
  assert.equal(lifecycle(r).fill, true);
});
test("UUID takes precedence over coincident RFQ numbers", () => {
  assert.equal(
    attach([rfq], [{ ...receipt, rfqNumber: "RF-1", rfqId: "different" }])[0]
      .receipts.length,
    0,
  );
});
test("Never infer stock ID from unrelated row IDs", () =>
  assert.equal(stock({ id: 8 }), undefined));
const row = { id: "10", quantity: "3", price: "100.20" };
const body = payload({ ...blank, id: "12" }, false, [row], {}, []);
test("Only two decimal places for sales rates", () => {
  assert.throws(() =>
    payload(
      { ...blank, id: "12" },
      false,
      [{ ...row, price: "10.239" }],
      {},
      [],
    ),
  );
});
test("Reject mismatched customer, quantity or document mode on review", () => {
  const r = {
    success: true,
    preview: true,
    document_type: "QUOTATION",
    customer: { id: 12 },
    subtotal: "300.60",
    gst_amount: "54.11",
    total_amount: "354.71",
    items: [
      {
        stock_id: 10,
        quantity: 3,
        unit_price: 100.2,
        gst_amount: 54.11,
        amount: 354.71,
      },
    ],
  };
  assert.equal(parsePreview(r, body).total_amount, 354.71);
  for (const v of [
    { customer: { id: 13 } },
    { items: [] },
    { document_type: "SALES_ORDER" },
    { preview: false },
  ])
    assert.throws(() => parsePreview({ ...r, ...v }, body));
});
test("Related document endpoints are restricted to the IMS sales API", () => {
  assert.equal(documentPath("/sql/v3/sales/dc/17/pdf"), "sales/dc/17/pdf");
  assert.throws(() =>
    documentPath("https://example.org/sql/v3/sales/pl/5/pdf"),
  );
  assert.throws(() => documentPath("/sql/v3/login"));
});
test("Reject related invoices outside the order or store", () => {
  const r = {
    success: true,
    sales_order: {
      id: 25,
      so_number: "SO-25",
      branch_id: 3,
      company_id: 1,
      customer_name: "Test",
      status: "confirmed",
    },
    packing_lists: [],
    delivery_challans: [],
    invoices: [],
  };
  const scope = { company: 1, branch: 3, admin: false };
  assert.equal(parseDocuments(r, scope, "INV", "25", 1).total, 0);
  assert.throws(() => parseDocuments(r, scope, "PL", "26", 1));
  assert.throws(() =>
    parseDocuments(r, { ...scope, branch: 2 }, "DC", "25", 1),
  );
});
