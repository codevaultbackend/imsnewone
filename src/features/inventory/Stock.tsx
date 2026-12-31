"use client";
import { useState, useEffect } from "react";
import { UsersRound } from "lucide-react";
import {
  getInventory,
  value,
  displayValue,
  type InventoryData,
  type Item,
} from "./api";
import type { IMSUser } from "../auth/contracts";
import "./stock.css";
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export function numeric(raw: string, currency = false) {
  if (!raw || !Number.isFinite(Number(raw))) return "—";
  return currency
    ? money.format(Number(raw))
    : Number(raw).toLocaleString("en-IN", { maximumFractionDigits: 6 });
}
export function Metrics({ data }: { data?: InventoryData }) {
  const s = data?.summary;
  const entries = [
    ["Total SKUs", s?.total_skus ?? s?.total_items],
    ["Total Stocks", s?.total_stock_value],
    ["Low Stock", s?.low_stock],
    ["Out of stock", s?.out_of_stock],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-section xl:grid-cols-4">
      {entries.map(([title, v], i) => (
        <div className="stockMetric" key={title}>
          <span>
            <UsersRound strokeWidth={1.5} />
          </span>
          <dt>{title}</dt>
          <dd>{v == null ? "—" : numeric(String(v), i === 1)}</dd>
        </div>
      ))}
    </dl>
  );
}
const fields = [
  ["product_name", "Item Name"],
  ["category", "Category"],
  ["quantity", "Quantity"],
  ["unit", "Units"],
  ["size", "Size (Sq.mm)"],
  ["hsn_code", "HSN"],
  ["price_per_piece", "Price/Piece"],
  ["costing", "Costing"],
  ["aging", "Aging"],
] as const;
export function StockTable({ items }: { items: Item[] }) {
  return (
    <div className="stockBox">
      <table className="stockTable stockOverview" aria-label="Inventory">
        <thead>
          <tr>
            {fields.map(([k, l]) => (
              <th key={k}>{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((row, i) => (
            <tr key={value(row, "id") || i}>
              {fields.map(([key, title]) => {
                const val = displayValue(row, key);
                return (
                  <td data-label={title} key={key}>
                    {key === "quantity"
                      ? numeric(val)
                      : key === "price_per_piece" || key === "costing"
                        ? numeric(val, true)
                        : val || "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function DashboardStock({ user }: { user: IMSUser }) {
  const [data, set] = useState<InventoryData>(),
    [page, go] = useState(1),
    [failed, fail] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    getInventory(user, page, c.signal)
      .then((d) => {
        if (!c.signal.aborted) set(d);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [page, user]);
  if (failed) return <p role="alert">Inventory unavailable.</p>;
  if (!data) return <p role="status">Loading inventory…</p>;
  const p = data.pagination;
  return data.items.length ? (
    <section className="grid min-w-0 gap-4">
      <StockTable items={data.items} />
      <div className="flex justify-between gap-3 text-secondary text-sm">
        <span>
          Showing {(page - 1) * p.limit + 1}–
          {(page - 1) * p.limit + data.items.length} of {p.total_items} records
        </span>
        <div className="flex gap-3">
          <button
            disabled={!p.has_previous_page}
            onClick={() => {
              set(undefined);
              go(page - 1);
            }}
          >
            Previous
          </button>
          <b className="text-primary">{page}</b>
          <button
            disabled={!p.has_next_page}
            onClick={() => {
              set(undefined);
              go(page + 1);
            }}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  ) : (
    <p>No inventory items found.</p>
  );
}
