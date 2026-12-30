import { z } from "zod";
import type { IMSUser } from "../auth/contracts";
const text = z.string().trim().min(1);
export const materials = z
  .array(
    z
      .object({
        itemId: text,
        itemCode: text,
        brand: z.string().nullish(),
        family: z.string().nullish(),
        hsnCode: z.string().nullish(),
        materialDescription: text,
        quantity: z.number().positive(),
        uom: text,
        receivedQuantity: z.number().nonnegative(),
      })
      .refine((x) => x.receivedQuantity <= x.quantity),
  )
  .min(1)
  .refine((a) => new Set(a.map((x) => x.itemId)).size === a.length);
export const recordSchema = z.object({
  id: z.uuid(),
  rfqNumber: text,
  companyId: z.coerce.string(),
  branchId: z.coerce.string(),
  rfqDate: z.string().optional(),
  createdAt: z.string().optional(),
  requiredBy: z.string().optional(),
  companyName: text.optional(),
  supplierName: z.string().nullish(),
  supplierGstin: z.string().nullish(),
  billingAddress: z.string().nullish(),
  referenceNumber: z.string().nullish(),
  remarks: z.string().nullish(),
  deliveryAddress: text.optional(),
  items: materials.optional(),
  approvalStatus: text,
  createdBy: z.coerce.string().optional(),
  paymentTerms: z.string().nullish(),
  department: z.string().nullish(),
  receivingStatus: z.string().optional(),
  status: text,
  invoiceUrl: z.string().nullish(),
  rejectionReason: z.string().nullish(),
});
export const full = recordSchema.extend({
  items: materials,
  deliveryAddress: text,
});
export type Row = z.infer<typeof recordSchema>;
export type Detail = z.infer<typeof full>;
export function inScope(r: Row, user: IMSUser) {
  return (
    user.is_active &&
    user.role === "user" &&
    !!user.company_id &&
    r.companyId === String(user.company_id) &&
    /^[1-9]\d*$/.test(r.branchId) &&
    (user.branches.includes("ALL") ||
      user.branches.includes(Number(r.branchId)))
  );
}
export function unwrap(raw: unknown): unknown {
  const obj = z.record(z.string(), z.unknown()).safeParse(raw);
  if (!obj.success) return raw;
  const v = obj.data;
  if (v.success === false)
    throw Error("Request rejected. Check the submitted details.");
  return v.data ?? v.rfqs ?? v.rfq ?? v.rows ?? v.grn ?? v;
}
export function parseList(raw: unknown, user: IMSUser) {
  return z
    .array(recordSchema)
    .parse(unwrap(unwrap(raw)))
    .filter((x) => inScope(x, user));
}
export function message(e: unknown) {
  return e instanceof z.ZodError
    ? "Unexpected RFQ data. Check the API response."
    : e instanceof Error
      ? e.message
      : "Service unavailable.";
}
export function state(r: Row) {
  if (r.approvalStatus === "rejected") return "Rejected";
  if (r.approvalStatus !== "approved") return "Pending";
  if (r.status === "purchased") return "Purchased";
  if (r.status === "completed") return "GRN filled";
  return r.status === "partially_received" ? "Partial" : "Approved";
}
export function date(s?: string) {
  if (!s) return "—";
  const d = new Date(s.slice(0, 10) + "T00:00:00");
  return Number.isNaN(+d)
    ? "—"
    : d.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}
export function totals(items: Detail["items"]) {
  const groups = new Map<string, number>();
  for (const x of items) {
    const k = x.uom.toLowerCase();
    groups.set(k, (groups.get(k) ?? 0) + x.quantity);
  }
  return Array.from(
    groups,
    ([k, v]) => Number(v.toFixed(3)) + (groups.size > 1 ? " " + k : ""),
  ).join(" · ");
}
export type Line = {
  id: string;
  name: string;
  code: string;
  brand?: string;
  family?: string;
  hsnCode?: string;
  spec: string;
  unit: string;
  qty: string;
};
export function blank(): Line {
  return {
    id: crypto.randomUUID(),
    name: "",
    code: "",
    spec: "",
    unit: "",
    qty: "",
  };
}
export function linesToItems(lines: Line[]) {
  const items = lines.flatMap(
    ({ id, name, code, spec, unit, qty, brand, family, hsnCode }, i) => {
      if (![name, code, spec, unit, qty].some((x) => x.trim())) return [];
      if (
        !name.trim() ||
        !unit.trim() ||
        !/^\d{1,13}(\.\d{1,3})?$/.test(qty) ||
        Number(qty) <= 0
      )
        throw Error(
          "Row " +
            (i + 1) +
            " needs an item name, unit and positive quantity with up to 3 decimals.",
        );
      return [
        {
          itemId: id,
          ...(brand?.trim() ? { brand: brand.trim() } : {}),
          ...(family?.trim() ? { family: family.trim() } : {}),
          ...(hsnCode?.trim() ? { hsnCode: hsnCode.trim() } : {}),
          itemCode: code.trim() || name.trim(),
          materialDescription: [name.trim(), spec.trim()]
            .filter(Boolean)
            .join(" — "),
          uom: unit.trim(),
          quantity: Number(qty),
          receivedQuantity: 0,
        },
      ];
    },
  );
  if (!items.length) throw Error("Add at least one item.");
  return materials.parse(items);
}
export function spreadsheet(rows: unknown[][]) {
  const [head, ...data] = rows;
  const headers =
    head?.map((v) =>
      String(v ?? "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z]/g, ""),
    ) ?? [];
  const indices = [
    ["itemname", "name"],
    ["specificationrequirement", "specification"],
    ["unit", "uom"],
    ["requiredqty", "requiredquantity", "quantity"],
    ["itemcode", "code"],
    ["brand"],
    ["family"],
    ["hsncode"],
  ].map((names) => headers.findIndex((v) => names.includes(v)));
  if ([0, 2, 3].some((i) => indices[i] < 0))
    throw Error(
      "Expected headers Item Name, Unit and Required Qty. Optional columns are Specification Requirement and Item Code.",
    );
  if (data.length > 500) throw Error("Import up to 500 rows.");
  const lines = data
    .map((row) => {
      const [name, spec, unit, qty, code, brand, family, hsnCode] = indices.map(
        (i) => String(row[i] ?? "").trim(),
      );
      return {
        ...blank(),
        name,
        spec,
        unit,
        qty,
        code,
        brand,
        family,
        hsnCode,
      };
    })
    .filter((x) => x.name || x.code || x.spec || x.unit || x.qty);
  linesToItems(lines);
  return lines;
}
export type Vendor = {
  name: string;
  address: string;
  email: string;
  contact: string;
  phone: string;
  gst: string;
  po: string;
};
export const emptyVendor: Vendor = {
  name: "",
  address: "",
  email: "",
  contact: "",
  phone: "",
  gst: "",
  po: "",
};
export function requests(
  base: {
    companyName: string;
    deliveryAddress: string;
    rfqDate: string;
    requiredBy: string;
    items: Detail["items"];
  },
  vendors: Vendor[],
) {
  if (!base.companyName.trim()) throw Error("Company profile unavailable.");
  if (!base.deliveryAddress.trim()) throw Error("Enter a delivery address.");
  if (!base.rfqDate || !base.requiredBy || base.requiredBy < base.rfqDate)
    throw Error("Required date must be on or after the RFQ date.");
  return (vendors.length ? vendors : [emptyVendor]).map((v) => ({
    ...base,
    rfqNumber: "",
    supplierName: v.name || undefined,
    supplierGstin: v.gst || undefined,
    billingAddress: v.address || undefined,
    referenceNumber: v.po || undefined,
    remarks:
      [v.contact && "Contact " + v.contact, v.email, v.phone]
        .filter(Boolean)
        .join(" · ") || undefined,
  }));
}
