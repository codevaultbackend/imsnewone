import { protectedRequest } from "../auth/session";
import type { IMSUser } from "../auth/contracts";
import { type Item, value } from "./api";

export const receivingRoot = "/api/inventory-in";
export type View = "receipts" | "summary" | "products" | "detail";
export function receiptUrl(view: View, id = "", page = 1) {
  if (view === "detail") {
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(id) || /^(summary|products)$/i.test(id))
      throw Error("Invalid receipt ID.");
    return receivingRoot + "/" + id;
  }
  const path = receivingRoot + (view === "receipts" ? "" : "/" + view);
  return page > 1 && view !== "summary" ? path + "?page=" + page : path;
}
function record(v: unknown): v is Item {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function check(row: Item, user: IMSUser) {
  const branch = value(row, "branch_id") || value(row, "store_id"),
    company = value(row, "company_id");
  if (
    (branch && branch !== String(user.branch_id)) ||
    (company && company !== String(user.company_id))
  )
    throw Error("Receipt outside your assigned store.");
}
export function parseReceiving(
  raw: unknown,
  view: View,
  user: IMSUser,
  id = "",
  page = 1,
) {
  const envelope = record(raw) ? raw : {};
  if (envelope.success === false) throw Error("Inventory request failed.");
  const body = envelope.data ?? raw,
    group = record(body) ? body : {};
  for (const obj of [envelope, group]) {
    check(obj, user);
    if (record(obj.scope)) check(obj.scope, user);
  }
  const keys =
    view === "products"
      ? [
          "products",
          "productSummary",
          "productReceivingSummary",
          "items",
          "rows",
          "results",
        ]
      : [
          "inventoryIns",
          "inventoryIn",
          "inventory_in",
          "inventory",
          "inventoryInRecords",
          "receipts",
          "records",
          "rows",
          "items",
          "results",
        ];
  const source = Array.isArray(body)
    ? body
    : keys.map((k) => group[k]).find(Array.isArray);
  let rows: Item[];
  if (view === "summary" || view === "detail") {
    const obj =
      view === "summary"
        ? (group.summary ?? body)
        : (group.inventoryIn ??
          group.inventory_in ??
          group.receipt ??
          group.record ??
          group.item ??
          body);
    if (!record(obj)) throw Error("Unexpected inventory response.");
    if (
      view === "detail" &&
      (value(obj, "id") || value(obj, "inventory_in_id")) !== id
    )
      throw Error("Receipt ID mismatch.");
    rows = [obj];
  } else {
    if (!Array.isArray(source) || !source.every(record))
      throw Error("Unexpected receiving list response.");
    rows = source;
  }
  for (const row of rows) check(row, user);
  const meta = group.pagination ?? envelope.pagination ?? group.meta ?? group;
  const p = record(meta) ? meta : {};
  if (p.page != null && Number(p.page) !== page)
    throw Error("Unexpected inventory page.");
  const count = Number(p.totalPages ?? p.total_pages);
  return {
    rows,
    next: Number.isFinite(count)
      ? page < count
      : p.hasNextPage === true || p.has_next_page === true,
  };
}
export async function loadReceiving(
  view: View,
  user: IMSUser,
  id: string,
  page: number,
  signal: AbortSignal,
) {
  if (
    !user.is_active ||
    !user.permissions.inventory ||
    !user.company_id ||
    !user.branch_id ||
    !(user.branches.includes("ALL") || user.branches.includes(user.branch_id))
  )
    throw Error("Inventory access required.");
  const raw = await protectedRequest(receiptUrl(view, id, page), { signal });
  return parseReceiving(raw, view, user, id, page);
}
