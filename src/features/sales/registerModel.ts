import { z } from "zod";
import type { Scope } from "./model";
const id = z.number().int().positive();
const count = z
  .union([z.number(), z.string().regex(/^\d+$/)])
  .transform(Number)
  .pipe(z.number().int().nonnegative());
const base = z.object({
  id,
  branch_id: id,
  company_id: id.optional(),
  client_id: id,
  customer_name: z.string(),
  so_number: z.string(),
  status: z.string(),
  created_at: z.string(),
  customer_po_number: z.string().nullish(),
  remarks: z.string().nullish(),
});
const order = base.extend({
  total_amount: z
    .union([z.number(), z.string().regex(/^\d+(\.\d+)?$/)])
    .transform(Number),
  pending_packing_items: count,
  total_packing_lists: count,
  total_products: count,
  quotation_no: z.string().nullish(),
  payment_terms: z.string().nullish(),
  customer_phone: z.string().nullish(),
  shipping_address: z.string().nullish(),
});
const packing = base.extend({
  sales_order_id: id,
  packing_number: z.string(),
  status_label: z.string().optional(),
  approval_state: z.string().nullish(),
  decision_reason: z.string().nullish(),
  rejection_reason: z.string().nullish(),
  delivery_challan_id: id.nullish(),
  branch_name: z.string().nullish(),
  total_packages: count,
  total_products: count,
  can_view_pl: z.boolean().optional(),
  can_download_pl: z.boolean().optional(),
  can_approve: z.boolean().optional(),
  can_reject: z.boolean().optional(),
});
const meta = z.object({
  success: z.literal(true),
  pagination: z.object({
    total: count,
    page: id,
    totalPages: count,
    limit: id,
  }),
});
export const statuses = {
  SO: [
    "pending",
    "confirmed",
    "on_hold",
    "partially_packed",
    "packed",
    "partially_dispatched",
    "dispatched",
    "completed",
    "invoiced",
    "cancelled",
  ],
  PL: ["pending_approval", "approved", "rejected", "cancelled"],
};
export type Entry = z.infer<typeof order> | z.infer<typeof packing>;
export function parseRegister(
  raw: unknown,
  kind: "SO" | "PL",
  scope: Scope,
  page: number,
) {
  const { pagination } = meta.parse(raw);
  const rows =
    kind === "SO"
      ? meta.extend({ orders: z.array(order) }).parse(raw).orders
      : meta.extend({ packing_lists: z.array(packing) }).parse(raw)
          .packing_lists;
  if (
    pagination.page !== page ||
    rows.some(
      (r) =>
        (scope.branch && scope.branch !== r.branch_id) ||
        (r.company_id != null && r.company_id !== scope.company),
    )
  )
    throw Error("Sales scope or page mismatch.");
  return { rows, pagination };
}
export function packable(r: Entry) {
  return (
    "pending_packing_items" in r &&
    r.pending_packing_items > 0 &&
    ["confirmed", "partially_packed", "partially_dispatched"].includes(r.status)
  );
}
