import test from "node:test";
import assert from "node:assert/strict";
import {
  receiptUrl,
  parseReceiving,
} from "../src/features/inventory/receiving";
import {
  productPayload,
  receivingPayload,
} from "../src/features/inventory/products";
import { displayValue } from "../src/features/inventory/api";
import type { IMSUser } from "../src/features/auth/contracts";
const user = { branch_id: 3, company_id: 1 } as IMSUser;
test("Inventory IN paths use the origin and validate receipt IDs", () => {
  assert.equal(receiptUrl("receipts"), "/api/inventory-in");
  assert.equal(receiptUrl("detail", "abc-123"), "/api/inventory-in/abc-123");
  assert.equal(receiptUrl("summary"), "/api/inventory-in/summary");
  assert.equal(receiptUrl("products"), "/api/inventory-in/products");
  assert.throws(() => receiptUrl("detail", "../summary"));
});
test("Assigned receipts only and strict single-receipt identity", () => {
  const row = { id: 5, branchId: 3, companyId: 1 };
  assert.deepEqual(
    parseReceiving(
      { data: { inventoryIns: [row], pagination: { page: 1, totalPages: 2 } } },
      "receipts",
      user,
    ),
    { rows: [row], next: true },
  );
  assert.throws(() =>
    parseReceiving({ data: [{ ...row, branchId: 4 }] }, "receipts", user),
  );
  assert.throws(() => parseReceiving({ data: row }, "detail", user, "6"));
  assert.deepEqual(
    parseReceiving({ data: { products: [row] } }, "products", user).rows,
    [row],
  );
});
test("JSON quantity and multipart image use one transport per receipt", () => {
  const form = new FormData();
  form.set("hsn_code", "012345");
  form.set("quantity", "45.500");
  form.set("size", "2.5");
  form.set("uom", "Mtr");
  assert.deepEqual(receivingPayload(productPayload(form), "auto"), {
    hsnCode: "012345",
    quantity: 45.5,
    size: "2.5",
    uom: "Mtr",
  });
  form.set("product_image", new Blob(["image"]), "qa.png");
  assert.ok(receivingPayload(productPayload(form), "auto") instanceof FormData);
  assert.throws(() => receivingPayload(productPayload(form), "json"));
});
test("Units and size resolve stock and receipt field names", () => {
  assert.equal(displayValue({ uom: "Mtr" }, "unit"), "Mtr");
  assert.equal(displayValue({ unit: "Nos" }, "unit"), "Nos");
  assert.equal(
    displayValue({ item_name: "Wire FRLS 16 sqmm Green" }, "size"),
    "16",
  );
  assert.equal(
    displayValue({ productName: "Wire 16 sqmm", size: "5" }, "size"),
    "5",
  );
});
