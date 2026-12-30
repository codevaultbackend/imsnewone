import { test } from "node:test";
import assert from "node:assert/strict";
import { payload, stock } from "@/features/sales/operations";
import { blank } from "@/features/sales/model";
const c = { ...blank, id: "25", type: "Customer" };
const row = { id: "10", quantity: "3", price: "100.50" };
const options = [
  { id: 10, name: "Wire", available: 4, tax: 18, rate: 200, status: "GOOD" },
];
test("Quotation excludes SO-only fields and GST", () => {
  assert.deepEqual(
    payload(
      c,
      false,
      [row],
      { valid_till: "2027-02-01", billing_address: "A" },
      options,
    ),
    {
      client_id: 25,
      valid_till: "2027-02-01",
      directly_convert_to_so: false,
      products: [{ stock_id: 10, quantity: 3, unit_price: 100.5 }],
    },
  );
});
test("Direct SO omits validity and blank prices", () => {
  assert.deepEqual(
    payload(
      c,
      true,
      [{ ...row, price: "" }],
      {
        valid_till: "2027-02-01",
        billing_address: " A ",
        shipping_address: "B",
        remarks: "",
      },
      options,
    ),
    {
      client_id: 25,
      billing_address: "A",
      shipping_address: "B",
      directly_convert_to_so: true,
      products: [{ stock_id: 10, quantity: 3 }],
    },
  );
});
test("Reject duplicate, oversized, empty or fractional product sets", () => {
  for (const rows of [
    [],
    [row, row],
    Array(201).fill(row),
    [{ ...row, quantity: "1.5" }],
    [{ ...row, price: "-1" }],
  ])
    assert.throws(() => payload(c, true, rows, {}, options));
});
test("Stock availability and condition", () => {
  assert.throws(
    () => payload(c, true, [{ ...row, quantity: "5" }], {}, options),
    /Insufficient/,
  );
  assert.throws(
    () => payload(c, true, [row], {}, [{ ...options[0], status: "BAD" }]),
    /GOOD/,
  );
  assert.equal(
    stock({ stock_id: 10, stock_status: "good", quantity: 0, gst_percent: 0 })
      ?.available,
    0,
  );
});
test("Reject invalid customer, dates and long terms", () => {
  assert.throws(() =>
    payload({ ...c, type: "To Branch" }, false, [row], {}, []),
  );
  assert.throws(() =>
    payload(c, false, [row], { valid_till: "2027-02-29" }, []),
  );
  assert.throws(() =>
    payload(c, true, [row], { remarks: "a".repeat(2001) }, []),
  );
});
