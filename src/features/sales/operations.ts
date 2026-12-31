import { z } from "zod";
import { protectedRequest } from "../auth/session";
import type { IMSUser } from "../auth/contracts";
import { scopeFor, today, type Person, type Doc } from "./model";
import { value, type Item } from "../inventory/api";

const positive = z.number().int().positive();
const amount = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^\d+(\.\d+)?$/)
      .transform(Number),
  ])
  .pipe(z.number().nonnegative());
export type Stock = {
  id: number;
  name: string;
  code?: string;
  category?: string;
  unit?: string;
  hsn?: string;
  available?: number;
  tax?: number;
  rate?: number;
  status: string;
};
export type Selection = { id: string; quantity: string; price: string };
export const fields = {
  customer_po_number: "Customer PO Number",
  billing_address: "Billing Address",
  shipping_address: "Shipping Address",
  payment_terms: "Payment Terms",
  place_of_supply: "Place of Supply",
  expected_delivery_date: "Expected Delivery Date",
  remarks: "Remarks",
  valid_till: "Valid Till",
};
export type Extra = Partial<Record<keyof typeof fields, string>>;
function employee(user: IMSUser) {
  const s = scopeFor(user);
  if (
    s.admin ||
    !s.branch ||
    !(user.branches.includes("ALL") || user.branches.includes(s.branch))
  )
    throw Error("Sales access to the assigned store is required.");
  return s.branch;
}
function optionalNumber(v: string) {
  return v.trim() && Number.isFinite(Number(v)) ? Number(v) : undefined;
}
export function stock(row: Item): Stock | undefined {
  const id = Number(value(row, "stock_id"));
  if (!Number.isSafeInteger(id) || id < 1) return;
  return {
    id,
    name: value(row, "product_name") || value(row, "item") || "Stock " + id,
    code: [value(row, "item_code"), value(row, "sku"), value(row, "brand")]
      .filter(Boolean)
      .join(" · "),
    category: value(row, "category"),
    unit: value(row, "unit"),
    hsn: value(row, "hsn"),
    status: (value(row, "stock_status") || value(row, "status")).toUpperCase(),
    available: optionalNumber(
      value(row, "available_quantity") ||
        value(row, "available_stock") ||
        value(row, "quantity"),
    ),
    tax: optionalNumber(
      value(row, "gst_percent") || value(row, "gst_percentage"),
    ),
    rate: optionalNumber(
      value(row, "unit_price") ||
        value(row, "rate") ||
        value(row, "selling_price"),
    ),
  };
}
export async function catalog(user: IMSUser, signal: AbortSignal) {
  const branch = employee(user);
  const rows = new Map<number, Stock>();
  const schema = z.object({
    success: z.literal(true),
    total: z.number().int().nonnegative(),
    page: positive,
    limit: positive,
    data: z.array(z.record(z.string(), z.unknown())),
  });
  for (let page = 1; ; page++) {
    const r = schema.parse(
      await protectedRequest("sales/items?page=" + page + "&limit=50", {
        signal,
      }),
    );
    if (r.page !== page || (!r.data.length && rows.size < r.total))
      throw Error("Incomplete product list.");
    for (const row of r.data) {
      const item = stock(row);
      if (
        !item ||
        rows.has(item.id) ||
        (row.branch_id != null && Number(row.branch_id) !== branch)
      )
        throw Error("Invalid sales product.");
      rows.set(item.id, item);
    }
    if (page * r.limit >= r.total) break;
  }
  return [...rows.values()];
}
export function payload(
  client: Person,
  direct: boolean,
  items: Selection[],
  extra: Extra,
  options: Stock[],
) {
  if (
    client.type.toUpperCase() !== "CUSTOMER" ||
    !positive.safeParse(Number(client.id)).success
  )
    throw Error("Select a customer from this store.");
  if (!items.length || items.length > 200)
    throw Error("Send 1 to 200 products.");
  const seen = new Set<number>();
  const products = items.map((item, index) => {
    const stock_id = Number(item.id),
      quantity = Number(item.quantity);
    if (
      !positive.safeParse(stock_id).success ||
      !positive.safeParse(quantity).success
    )
      throw Error(
        "Enter a valid stock ID and whole quantity on row " + (index + 1) + ".",
      );
    if (seen.has(stock_id)) throw Error("Combine duplicate stock IDs.");
    seen.add(stock_id);
    const product = options.find((v) => v.id === stock_id);
    if (
      product?.status &&
      !["GOOD", "IN_STOCK", "LOW_STOCK"].includes(product.status)
    )
      throw Error(product.name + " must have GOOD stock status.");
    if (product?.available != null && quantity > product.available)
      throw Error("Insufficient stock for " + product.name + ".");
    if (!item.price.trim()) return { stock_id, quantity };
    const unit_price = Number(item.price);
    if (
      !/^\d+(\.\d{1,2})?$/.test(item.price.trim()) ||
      !Number.isFinite(unit_price) ||
      unit_price < 0
    )
      throw Error("Enter a valid unit price with at most two decimals.");
    return { stock_id, quantity, unit_price };
  });
  const details: Extra = {};
  for (const k of Object.keys(fields) as (keyof Extra)[]) {
    if (direct === (k === "valid_till")) continue;
    const v = extra[k]?.trim();
    if (!v) continue;
    if (v.length > 2000) throw Error(fields[k] + " exceeds 2000 characters.");
    if (
      (k === "valid_till" || k === "expected_delivery_date") &&
      !z.iso.date().safeParse(v).success
    )
      throw Error("Invalid " + fields[k] + ".");
    details[k] = v;
  }
  return {
    client_id: Number(client.id),
    create_quotation: !direct,
    ...details,
    products,
  };
}
function unwrap(raw: unknown) {
  const result = z
    .looseObject({ success: z.boolean(), message: z.string().optional() })
    .safeParse(raw);
  if (!result.success)
    throw Error(
      "Unexpected server response. Check the record before retrying.",
    );
  if (!result.data.success)
    throw Error(result.data.message || "Request rejected.");
  return result.data.data ?? result.data;
}
export async function createCustomer(
  user: IMSUser,
  p: Person,
): Promise<Person> {
  const branch = employee(user);
  const data = {
    company_name: p.name.trim(),
    contact_person: p.contact.trim(),
    phone: p.phone.trim(),
    email: p.email.trim(),
    address: p.address.trim(),
    po_number: p.po?.trim() || "",
    gst_number: p.gst.trim(),
  };
  const raw = unwrap(
    await protectedRequest("sales/clients-create", { method: "POST", data }),
  );
  const parsed = z
    .object({
      client: z.object({
        id: positive,
        branch_id: positive,
        name: z.string(),
        client_code: z.string(),
        client_type: z.literal("CUSTOMER"),
        phone: z.string().nullish(),
        email: z.string().nullish(),
        address: z.string().nullish(),
        gst_number: z.string().nullish(),
        po_number: z.string().nullish(),
      }),
    })
    .safeParse(raw);
  if (!parsed.success || parsed.data.client.branch_id !== branch)
    throw Error(
      "Client response did not match this store. Check before retrying.",
    );
  const c = parsed.data.client;
  return {
    ...p,
    id: String(c.id),
    name: c.name,
    type: "Customer",
    code: c.client_code,
    phone: c.phone ?? p.phone,
    email: c.email ?? p.email,
    address: c.address ?? p.address,
    gst: c.gst_number ?? p.gst,
    po: c.po_number ?? p.po,
  };
}
export type Request = ReturnType<typeof payload>;
const itemSchema = z.object({
  product_name: z.string().nullish(),
  item: z.string().nullish(),
  stock_id: positive,
  quantity: positive,
  unit_price: amount,
  gst_percent: amount,
});
const resultSchema = z.object({
  id: positive,
  branch_id: positive,
  client_id: positive,
  quotation_no: z.string().nullish(),
  so_number: z.string().nullish(),
  total_amount: amount,
  gst_amount: amount.nullish(),
  status: z.string(),
  v3_data: z.object({ items: z.array(itemSchema).optional() }).nullish(),
});
export async function createDocument(
  user: IMSUser,
  customer: Person,
  body: Request,
): Promise<Doc> {
  const branch = employee(user);
  const direct = !body.create_quotation;
  if (
    customer.type.toUpperCase() !== "CUSTOMER" ||
    Number(customer.id) !== body.client_id
  )
    throw Error("Customer mismatch.");
  const raw = unwrap(
    await protectedRequest("sales/qt-gen", { method: "POST", data: body }),
  );
  const parsed = z
    .object({
      document_type: z.literal(direct ? "SALES_ORDER" : "QUOTATION"),
      [direct ? "sales_order" : "quotation"]: resultSchema,
    })
    .safeParse(raw);
  if (!parsed.success)
    throw Error(
      "Unexpected creation response. Check the listing before resubmitting.",
    );
  const result = resultSchema.parse(
    parsed.data[direct ? "sales_order" : "quotation"],
  );
  const number = direct ? result.so_number : result.quotation_no;
  if (
    result.branch_id !== branch ||
    result.client_id !== Number(customer.id) ||
    !number
  )
    throw Error("Record mismatch. Check the listing before resubmitting.");
  const id = String(result.id);
  const lines = (result.v3_data?.items ?? []).map((i) => ({
    name: i.product_name || i.item || "Stock " + i.stock_id,
    qty: i.quantity,
    rate: i.unit_price,
    tax: i.gst_percent,
  }));
  const note = [
    body.valid_till && "Valid till " + body.valid_till,
    body.remarks,
    result.gst_amount != null && "GST ₹" + result.gst_amount,
    ...(!lines.length
      ? body.products.map((x) => "Stock " + x.stock_id + " × " + x.quantity)
      : []),
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    id,
    number,
    kind: direct ? "SO" : "QT",
    so: direct ? number : "",
    orderId: direct ? id : "",
    parent: "",
    date: today(),
    customer,
    lines,
    value: result.total_amount,
    status: result.status,
    note,
    po: body.customer_po_number || "",
    eway: "",
    pending: result.status === "pending",
    packable: false,
    draft: false,
  };
}

export async function customerList(
  user: IMSUser,
  search: string,
  signal: AbortSignal,
): Promise<Person[]> {
  const branch = employee(user);
  const data = await protectedRequest(
    "sales/clients?" + new URLSearchParams({ search: search.trim() }),
    { signal },
  );
  const response = z
    .object({
      success: z.literal(true).optional(),
      clients: z.array(z.record(z.string(), z.unknown())),
    })
    .safeParse(data);
  if (!response.success)
    throw Error("Customer list unavailable. Retry search.");
  return response.data.clients
    .filter(
      (v) => String(v.client_type ?? "customer").toLowerCase() === "customer",
    )
    .map((v) => {
      const id = positive.safeParse(Number(v.id));
      const name = String(
        v.company_name || v.name || v.customer_name || "",
      ).trim();
      if (
        !id.success ||
        !name ||
        (v.branch_id != null && Number(v.branch_id) !== branch) ||
        (v.company_id != null && Number(v.company_id) !== user.company_id)
      )
        throw Error("Customer record or store mismatch.");
      return {
        id: String(id.data),
        name,
        code: String(v.client_code || ""),
        gst: String(v.gst_number || ""),
        type: "Customer",
        contact: String(v.contact_person || ""),
        phone: String(v.phone || ""),
        email: String(v.email || ""),
        address: String(v.address || v.billing_address || ""),
        po: String(v.po_number || ""),
        store: String(v.branch_name || ""),
      };
    });
}
const quotePreview = z.object({
  success: z.literal(true),
  preview: z.literal(true),
  document_type: z.enum(["QUOTATION", "SALES_ORDER"]),
  customer: z.object({ id: positive }),
  items: z.array(
    z.object({
      stock_id: positive,
      quantity: z.coerce.number().int().positive(),
      unit_price: amount,
      gst_amount: amount,
      amount,
    }),
  ),
  subtotal: amount,
  gst_amount: amount,
  total_amount: amount,
});
export function parsePreview(raw: unknown, body: Request) {
  const r = quotePreview.safeParse(raw);
  if (
    !r.success ||
    r.data.customer.id !== body.client_id ||
    r.data.document_type !==
      (body.create_quotation ? "QUOTATION" : "SALES_ORDER") ||
    r.data.items.length !== body.products.length ||
    body.products.some(
      (p) =>
        !r.data.items.some(
          (v) =>
            v.stock_id === p.stock_id &&
            v.quantity === p.quantity &&
            (p.unit_price === undefined || p.unit_price === v.unit_price),
        ),
    )
  )
    throw Error(
      "Preview does not match this request. Check the products and review again.",
    );
  return r.data;
}
export async function review(body: Request, signal: AbortSignal) {
  const { create_quotation, client_id, products } = body;
  return parsePreview(
    await protectedRequest("sales/qt-preview", {
      method: "POST",
      data: { create_quotation, client_id, products },
      signal,
    }),
    body,
  );
}
