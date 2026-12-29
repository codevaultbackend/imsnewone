import { z } from "zod";
import { api } from "@/config/api";
import { id, type Store, type Employee } from "./management";

const count = z.number().int().nonnegative();
const amount = z.number().nonnegative();
const order = z.object({ pending: count, completed: count, returns: count });
export const summary = z.object({
  companyId: id,
  storeId: id.nullable(),
  period: z.enum(["daily", "weekly", "monthly"]),
  inventoryValue: amount,
  purchase: order,
  sales: order,
  movement: z
    .array(
      z.object({ label: z.string().min(1), incoming: count, outgoing: count }),
    )
    .max(31),
  stock: z.object({ available: count, low: count, out: count }),
  stores: z.array(
    z.object({
      id,
      quantity: count,
      purchase: count,
      sale: count,
      incoming: count,
      outgoing: count,
    }),
  ),
  activities: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      at: z.iso.datetime({ offset: true }),
    }),
  ),
});
export type Summary = z.infer<typeof summary>;
export type Period = Summary["period"];
export type Plot = { label: string; incoming: number; outgoing: number };
export type Slice = { label: string; value: number };
export function analyticsPath(
  companyId: number,
  storeId: number | null,
  period: Period,
) {
  if (!api.analytics) return "";
  const params = new URLSearchParams({
    companyId: String(id.parse(companyId)),
    period,
  });
  if (storeId !== null) params.set("storeId", String(id.parse(storeId)));
  return api.analytics + "?" + params;
}
export function parseSummary(
  raw: unknown,
  companyId: number,
  storeId: number | null,
  period: Period,
) {
  const data = summary.parse(raw);
  if (
    data.companyId !== companyId ||
    data.storeId !== storeId ||
    data.period !== period ||
    new Set(data.stores.map((x) => x.id)).size !== data.stores.length ||
    (storeId !== null && data.stores.some((x) => x.id !== storeId))
  )
    throw Error("Incorrect dashboard scope");
  return data;
}
export function storeStats(rows: Store[], group: "state" | "type") {
  const groups = new Map<string, Plot>();
  let active = 0,
    inactive = 0;
  for (const row of rows) {
    const label = row[group]?.trim().replaceAll("_", " ") || "Unspecified";
    const item = groups.get(label) ?? { label, incoming: 0, outgoing: 0 };
    if (row.status === "ACTIVE") {
      item.incoming++;
      active++;
    } else {
      item.outgoing++;
      if (row.status === "INACTIVE") inactive++;
    }
    groups.set(label, item);
  }
  const sorted = [...groups.values()].sort(
    (a, b) =>
      b.incoming + b.outgoing - a.incoming - a.outgoing ||
      a.label.localeCompare(b.label),
  );
  if (sorted.length > 6) {
    const tail = sorted.splice(5);
    sorted.push({
      label: "Remaining",
      incoming: tail.reduce((n, x) => n + x.incoming, 0),
      outgoing: tail.reduce((n, x) => n + x.outgoing, 0),
    });
  }
  return {
    plot: sorted,
    slices: [
      { label: "Active", value: active },
      { label: "Inactive", value: inactive },
      { label: "Other", value: rows.length - active - inactive },
    ],
  };
}
export function teamStats(rows: Employee[]) {
  const active = rows.filter((x) => x.is_active);
  return {
    plot: (["sales", "purchase", "inventory"] as const).map((key) => ({
      label: key[0].toUpperCase() + key.slice(1),
      incoming: active.filter((x) => x.permissions[key]).length,
      outgoing: active.filter((x) => !x.permissions[key]).length,
    })),
    slices: [
      { label: "Active", value: active.length },
      { label: "Inactive", value: rows.length - active.length },
    ],
  };
}
