import { listing, object, arr, text, scoped, type Data } from "./api";
import type { IMSUser } from "../auth/contracts";
export const norm = (v: unknown) =>
  text(v, "").trim().toLowerCase().replace(/[ -]+/g, "_");
export const purchased = (v: Data) =>
  ["converted", "purchased"].includes(
    norm(v.purchaseStatus ?? v.purchase_status),
  ) ||
  norm(v.status) === "purchased" ||
  object(v.actions).canViewPurchase === true;
export function lifecycle(v: Data) {
  const receipts = arr(v.receipts);
  const active = receipts.filter((r) => norm(r.approvalStatus) !== "rejected");
  const approval = norm(v.approvalStatus ?? v.approval_status ?? v.status);
  const receiving = norm(v.receivingStatus ?? v.receiving_status ?? v.status);
  const partial = receiving === "partially_received";
  const complete = [
    "completed",
    "received",
    "fully_received",
    "purchased",
    "grn_filled",
  ].includes(receiving);
  const allowed = object(v.actions).canConvertToGRN ?? v.canConvertToGRN;
  const bought =
    purchased(v) || (!partial && active.length > 0 && active.every(purchased));
  const fill =
    !bought &&
    !complete &&
    approval === "approved" &&
    allowed === true &&
    (!active.length || partial);
  const label = bought
    ? "Purchased"
    : approval === "rejected"
      ? "Rejected"
      : partial
        ? "Partially received"
        : active.some((r) => norm(r.approvalStatus) === "pending")
          ? "GRN pending"
          : complete || active.length
            ? "GRN filled"
            : approval === "approved"
              ? "Approved"
              : approval === "pending"
                ? "Pending"
                : text(v.status, "Unavailable");
  return { label, fill, receipts };
}
export function attach(rows: Data[], grns: Data[]) {
  return rows.map((v) => {
    const embedded = [
      ...arr(v.grns),
      ...[v.grn, v.latestGrn].map(object).filter((g) => g.id || g.grnId),
    ];
    const related = grns.filter((g) => {
      const id = g.rfqId ?? g.rfq_id ?? object(g.rfqDetails).id;
      return id != null
        ? String(id) === String(v.id)
        : !!v.rfqNumber && g.rfqNumber === v.rfqNumber;
    });
    const linked = new Map<string, Data>();
    for (const g of [...embedded, ...related]) {
      const id = text(g.id ?? g.grnId, "");
      if (id) linked.set(id, { ...linked.get(id), ...g, id });
    }
    const id = text(v.grnId ?? v.grn_id, "");
    if (id && !linked.has(id))
      linked.set(id, {
        id,
        actions: v.actions,
        purchaseStatus: v.purchaseStatus,
        approvalStatus: v.grnApprovalStatus,
        invoiceNumber: v.invoiceNumber,
      });
    return { ...v, receipts: [...linked.values()] };
  });
}
export async function receiptsFor(
  user: IMSUser,
  rows: Data[],
  signal: AbortSignal,
) {
  for (const row of rows)
    for (const g of [...arr(row.grns), object(row.grn), object(row.latestGrn)])
      scoped(user, g);
  if (
    !rows.length ||
    !(user.permissions.purchase || user.permissions.inventory)
  )
    return attach(rows, []);
  if (
    rows.every(
      (r) =>
        norm(r.approvalStatus) === "pending" ||
        norm(r.approvalStatus) === "rejected",
    )
  )
    return attach(rows, []);
  const all: Data[] = [];
  const seen = new Set<string>();
  for (let page = 1; ; page++) {
    const result = await listing(
      user,
      "grns",
      new URLSearchParams({ page: String(page), limit: "100" }),
      signal,
    );
    const pagination = result.pagination;
    if (Number(pagination.page ?? page) !== page)
      throw Error("GRN page mismatch.");
    for (const g of result.rows) {
      const id = text(g.id ?? g.grnId, "");
      if (!id || seen.has(id)) throw Error("Invalid GRN listing.");
      seen.add(id);
      all.push(g);
    }
    if (!result.rows.length || page >= Number(pagination.totalPages ?? 1))
      break;
  }
  return attach(rows, all);
}
