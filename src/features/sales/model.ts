import { z } from "zod";
import type { IMSUser } from "../auth/contracts";
const id = z.number().int().positive();
const count = z.number().int().nonnegative().nullable();
const amount = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^\d+(\.\d+)?$/)
      .transform(Number),
  ])
  .nullable();
const nullable = z.string().nullish();
export const dashboard = z.object({
  success: z.literal(true),
  scope: z.object({
    type: z.enum(["company", "branch"]),
    company_id: id.nullish(),
    branch_id: id.nullish(),
  }),
  summary: z.object({
    total_customers: count,
    pending_quotations: count,
    active_sales_orders: count,
    sales_returns: count,
  }),
  pagination: z.object({
    page: id,
    totalPages: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
  }),
  customers: z.array(
    z.object({
      client_id: id,
      customer_name: z.string(),
      client_code: nullable,
      gst_number: nullable,
      company_id: id,
      branch_id: id.nullish(),
      branch_name: nullable,
      branch_code: nullable,
      total_sales_orders: count,
      total_order_value: amount,
      total_invoiced: count,
      pending_value: amount,
      action_required_count: count,
      sales_orders: z.array(
        z.object({
          id,
          so_number: z.string(),
          date: nullable,
          value: amount,
          status: z.string(),
          pending_packing_items: count,
          pending_dispatch_items: count,
          action_required: z.boolean(),
        }),
      ),
    }),
  ),
});
export type Dashboard = z.infer<typeof dashboard>;
export type Scope = { company: number; branch?: number; admin: boolean };
export function scopeFor(
  user: IMSUser,
  admin?: { id: number; branch?: number },
): Scope {
  if (user.is_active && user.role === "super_admin" && admin)
    return {
      company: id.parse(admin.id),
      branch: id.optional().parse(admin.branch),
      admin: true,
    };
  if (
    user.is_active &&
    user.role === "user" &&
    user.permissions.sales &&
    user.company_id &&
    user.branch_id &&
    !admin
  )
    return { company: user.company_id, branch: user.branch_id, admin: false };
  throw Error(
    "An active sales account with an assigned company and branch is required.",
  );
}
export function params(s: Scope) {
  const q = new URLSearchParams();
  if (s.admin)
    q.set(s.branch ? "branch_id" : "company_id", String(s.branch || s.company));
  return q;
}
export function verify(data: Dashboard, s: Scope) {
  if (
    data.scope.type !== (s.branch ? "branch" : "company") ||
    (data.scope.branch_id !== s.branch && !!s.branch) ||
    (data.scope.company_id != null && data.scope.company_id !== s.company) ||
    (!s.branch && data.scope.company_id !== s.company) ||
    data.customers.some(
      (c) =>
        c.company_id !== s.company || (s.branch && c.branch_id !== s.branch),
    )
  )
    throw Error("Sales data is outside the selected scope.");
  return data;
}
export const person = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  gst: z.string(),
  type: z.string(),
  contact: z.string(),
  phone: z.string(),
  email: z.string(),
  address: z.string(),
  store: z.string(),
  po: z.string().optional(),
});
export type Person = z.infer<typeof person>;
export const blank: Person = {
  id: "",
  name: "",
  code: "",
  gst: "",
  type: "Customer",
  contact: "",
  phone: "",
  email: "",
  address: "",
  store: "",
};
const line = z.object({
  name: z.string(),
  qty: id,
  rate: z.number().nonnegative(),
  tax: z.number().min(0).max(100),
});
export type Line = z.infer<typeof line>;
export const names = {
  SO: "Sales Order",
  QT: "Quotation",
  PL: "Packing List",
  DC: "Delivery Challan",
  INV: "Invoice",
  RT: "Sales Return",
};
export type Kind = keyof typeof names;
export const recordSchema = z.object({
  id: z.string(),
  kind: z.enum(["QT", "SO", "PL", "DC", "INV", "RT"]),
  number: z.string(),
  so: z.string(),
  orderId: z.string(),
  parent: z.string(),
  date: z.string(),
  customer: person,
  lines: z.array(line),
  value: amount,
  status: z.string(),
  note: z.string(),
  po: z.string(),
  eway: z.string(),
  pending: z.boolean(),
  packable: z.boolean(),
  draft: z.boolean(),
});
export type Doc = z.infer<typeof recordSchema>;
export const ledger = z.object({
  clients: z.array(person),
  records: z.array(recordSchema),
});
export type Ledger = z.infer<typeof ledger>;
export function fromAPI(c: Dashboard["customers"][number]) {
  const customer = {
    ...blank,
    id: String(c.client_id),
    name: c.customer_name,
    code: c.client_code || "",
    gst: c.gst_number || "",
    type: "Customer",
    store: [c.branch_code, c.branch_name].filter(Boolean).join(" "),
  };
  const orders: Doc[] = c.sales_orders.map((o) => ({
    id: String(o.id),
    kind: "SO",
    number: o.so_number,
    so: o.so_number,
    orderId: String(o.id),
    parent: "",
    date: o.date?.slice(0, 10) || "",
    customer,
    lines: [],
    value: o.value,
    status: o.status,
    note:
      "Pending packing items: " +
      (o.pending_packing_items ?? "N/A") +
      " · Pending dispatch items: " +
      (o.pending_dispatch_items ?? "N/A"),
    po: "",
    eway: "",
    pending: o.action_required,
    packable:
      o.action_required &&
      (o.pending_packing_items ?? 0) > 0 &&
      ["confirmed", "partially_packed", "partially_dispatched"].includes(
        o.status,
      ),
    draft: false,
  }));
  return { customer, orders, summary: c };
}
export const money = (n: number | null) =>
  n == null
    ? "N/A"
    : "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function dateLabel(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(+d)
    ? "N/A"
    : d.toLocaleDateString("en-GB", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const total = (lines: Line[]) =>
  lines.reduce(
    (sum, l) =>
      sum +
      Math.round((Math.round(l.rate * 100) * l.qty * (100 + l.tax)) / 100),
    0,
  ) / 100;
export const qty = (d: Doc) => d.lines.reduce((s, l) => s + l.qty, 0);
export const pretty = (status: string) =>
  status.replaceAll("_", " ").replace(/\b\w/g, (v) => v.toUpperCase());
export function make(
  kind: Kind,
  customer: Person,
  lines: Line[],
  note = "",
  po = "",
  parent?: Doc,
): Doc {
  const id = crypto.randomUUID(),
    date = today(),
    number = kind + "-" + date.slice(0, 4) + "-" + id.slice(0, 8).toUpperCase();
  return {
    id,
    kind,
    number,
    so: kind === "SO" ? number : parent?.so || "",
    orderId: kind === "SO" ? id : parent?.orderId || "",
    parent: parent?.id || "",
    date,
    customer,
    lines,
    note,
    po,
    eway: "",
    value: total(lines),
    status: {
      SO: "confirmed",
      QT: "pending",
      PL: "pending_approval",
      DC: "approved",
      INV: "E-way bill Pending",
      RT: "pending",
    }[kind],
    pending: kind === "SO" || kind === "QT",
    packable: kind === "SO",
    draft: true,
  };
}
export function advance(d: Doc, kind: Kind, note: string, lines = d.lines) {
  if (!(
    (d.kind === "QT" && kind === "SO" && d.pending) ||
    (d.kind === "SO" && kind === "PL" && d.packable) ||
    (d.kind === "PL" && d.status === "approved" && kind === "DC") ||
    (d.kind === "DC" && kind === "INV") ||
    (kind === "RT" && d.kind === "INV")
  ))
    throw Error("This action is unavailable.");
  if (!lines.length || !line.array().safeParse(lines).success)
    throw Error("Add valid products first.");
  return make(kind, d.customer, lines, note, d.po, d);
}
