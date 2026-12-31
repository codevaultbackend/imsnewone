import { z } from "zod";
import { protectedRequest } from "../auth/session";
import { api } from "@/config/api";
import { money, type Scope } from "./model";
const id = z.number().int().positive();
const count = z
  .union([z.string().regex(/^\d+(\.\d+)?$/), z.number()])
  .transform(Number);
const doc = z.object({
  id,
  number: z.string().nullish(),
  packing_number: z.string().nullish(),
  dc_number: z.string().nullish(),
  challan_number: z.string().nullish(),
  invoice_no: z.string().nullish(),
  created_at: z.string(),
  challan_date: z.string().nullish(),
  dispatch_date: z.string().nullish(),
  quantity: count.nullish(),
  total_amount: count.nullish(),
  status: z.string(),
  approval_state: z.string().nullish(),
  view_url: z.string().nullish(),
  pdf_url: z.string().nullish(),
  packing_list_id: id.optional(),
});
const order = z.object({
  id,
  branch_id: id,
  company_id: id.optional(),
  customer_name: z.string(),
  so_number: z.string(),
  status: z.string(),
});
const related = z.object({
  success: z.literal(true),
  sales_order: order,
  packing_lists: z.array(doc),
  delivery_challans: z.array(doc),
  invoices: z.array(doc),
});
const dc = doc.extend({
  sales_order_id: id,
  branch_id: id,
  company_id: id.optional(),
  customer_name: z.string(),
  so_number: z.string(),
  packing_list_id: id,
});
const challans = z.object({
  success: z.literal(true),
  delivery_challans: z.array(dc),
  pagination: z.object({
    page: id,
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});
function scopeCheck(v: { branch_id: number; company_id?: number }, s: Scope) {
  if (
    (s.branch && s.branch !== v.branch_id) ||
    (v.company_id != null && s.company !== v.company_id)
  )
    throw Error("Document outside this store or company.");
}
export function documentPath(url: string) {
  const path = url.startsWith("/sql/v3/")
    ? url.slice(8)
    : url.startsWith(api.baseUrl()) && api.baseUrl()
      ? url.slice(api.baseUrl().length)
      : url;
  if (
    !/^sales\/(?:(?:dc|pl)\/[1-9]\d*|sales-orders\/[1-9]\d*(?:\/documents\/invoices\/[1-9]\d*)?)\/(?:json|pdf|html)$/.test(
      path,
    )
  )
    throw Error("Invalid document endpoint.");
  return path;
}
export async function pdfFile(url: string, name: string) {
  const path = documentPath(url);
  if (!path.endsWith("/pdf")) throw Error("Invalid PDF URL.");
  const blob = await protectedRequest(path, { responseType: "blob" });
  if (!(blob instanceof Blob) || (await blob.slice(0, 5).text()) !== "%PDF-")
    throw Error("The API did not return a PDF.");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[^a-z0-9_-]/gi, "_") + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function detailSO(id: string, s: Scope) {
  if (!/^[1-9]\d*$/.test(id)) throw Error("Invalid order ID.");
  const raw = await protectedRequest("sales/sales-orders/" + id);
  const d = z
    .object({
      sales_order: order.extend({
        branch_id: z.number().optional(),
        total_amount: count,
        created_at: z.string(),
        quotation_no: z.string().nullish(),
      }),
      items: z.array(
        z.object({
          ordered_quantity: count,
          product_name: z.string().nullish(),
          stock_id: z.number().optional(),
        }),
      ),
    })
    .safeParse(raw);
  if (!d.success || String(d.data.sales_order.id) !== id)
    throw Error("Invalid order details.");
  const { sales_order: o, items } = d.data;
  if (o.branch_id) scopeCheck({ ...o, branch_id: o.branch_id }, s);
  return {
    sales_order: o.so_number,
    quotation: o.quotation_no,
    customer: o.customer_name,
    total_quantity: items.reduce((n, i) => n + i.ordered_quantity, 0),
    value: money(o.total_amount),
    created: o.created_at,
    status: o.status,
    items,
  };
}
export type Kind = "PL" | "DC" | "INV";
export function parseDocuments(
  raw: unknown,
  scope: Scope,
  kind: Kind,
  so: string,
  page: number,
) {
  if (so) {
    const result = related.safeParse(raw);
    if (!result.success || String(result.data.sales_order.id) !== so)
      throw Error("Invalid related documents.");
    const d = result.data;
    scopeCheck(d.sales_order, scope);
    const rows = (
      kind === "PL"
        ? d.packing_lists
        : kind === "DC"
          ? d.delivery_challans
          : d.invoices
    ).map((v) => ({
      ...v,
      so_number: d.sales_order.so_number,
      customer_name: d.sales_order.customer_name,
      sales_order_id: d.sales_order.id,
    }));
    return { rows, total: rows.length, pages: 1 };
  }
  const result = challans.safeParse(raw);
  if (!result.success || result.data.pagination.page !== page)
    throw Error("Invalid delivery challan list.");
  const d = result.data;
  for (const v of d.delivery_challans) scopeCheck(v, scope);
  return {
    rows: d.delivery_challans,
    total: d.pagination.total,
    pages: d.pagination.totalPages,
  };
}
