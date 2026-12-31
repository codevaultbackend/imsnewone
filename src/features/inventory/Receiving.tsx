"use client";
import { useState, useEffect } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import type { IMSUser } from "../auth/contracts";
import { displayValue, value, type Item } from "./api";
import { loadReceiving, type View } from "./receiving";
import { button, primary, input, panel } from "./styles";
import { numeric } from "./Stock";

const tabs = [
  ["receipts", "Receipts"],
  ["products", "Products received"],
  ["summary", "Summary"],
] as const;
function info(row: Item, summary: boolean) {
  const pairs = Object.entries(row).filter(
    ([k, v]) =>
      ![
        "success",
        "message",
        "id",
        "companyId",
        "branchId",
        "createdBy",
      ].includes(k) && ["string", "number", "boolean"].includes(typeof v),
  );
  return pairs.length ? (
    <dl className="grid gap-4 grid-cols-2 lg:grid-cols-3">
      {pairs.map(([k, v]) => (
        <div className={panel + " break-words"} key={k}>
          <dt className="capitalize text-grid text-secondary">
            {k.replaceAll("_", " ").replace(/([a-z])([A-Z])/g, "$1 $2")}
          </dt>
          <dd className="mt-1 text-field font-medium">
            {/amount|value|price|cost/i.test(k) && Number.isFinite(Number(v))
              ? numeric(String(v), true)
              : String(v) || "—"}
          </dd>
        </div>
      ))}
    </dl>
  ) : (
    <p>
      {summary
        ? "No summary values available."
        : "Receipt details unavailable."}
    </p>
  );
}
export default function Receiving({
  user,
  close,
}: {
  user: IMSUser;
  close: () => void;
}) {
  const [tab, select] = useState<View>("receipts"),
    [id, open] = useState(""),
    [page, go] = useState(1),
    [query, search] = useState(""),
    [version, reload] = useState(0);
  const view = id ? "detail" : tab;
  const index = id ? 1 : page;
  const key = JSON.stringify([
    view,
    id,
    index,
    user.id,
    user.company_id,
    user.branch_id,
    version,
  ]);
  const [result, set] = useState<{
    key: string;
    data?: Awaited<ReturnType<typeof loadReceiving>>;
    error?: string;
  }>();
  useEffect(() => {
    const c = new AbortController();
    loadReceiving(view, user, id, index, c.signal)
      .then((data) => {
        if (!c.signal.aborted) set({ key, data });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          set({
            key,
            error: e instanceof Error ? e.message : "Unable to load receipts.",
          });
      });
    return () => c.abort();
  }, [view, user, id, index, key]);
  const active = result?.key === key ? result : undefined;
  const rows =
    active?.data?.rows.filter((r) =>
      [
        "product_name",
        "product_code",
        "inventory_in_number",
        "unit",
        "size",
        "hsn_code",
        "category",
      ].some((k) =>
        displayValue(r, k).toLowerCase().includes(query.trim().toLowerCase()),
      ),
    ) ?? [];
  return (
    <section className="grid min-w-0 grid-cols-1 gap-section">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h1 className="text-page leading-normal font-medium">
          {id ? "Receipt details" : "Inventory IN"}
        </h1>
        <button className={button} onClick={() => (id ? open("") : close())}>
          <ArrowLeft />
          {id ? "Receipts" : "Inventory overview"}
        </button>
      </div>
      <div className="flex flex-wrap gap-3">
        {!id &&
          tabs.map(([k, label]) => (
            <button
              aria-pressed={k === tab}
              key={k}
              className={k === tab ? primary : button}
              onClick={() => {
                select(k);
                go(1);
                search("");
              }}
            >
              {label}
            </button>
          ))}
        <button className={button} onClick={() => reload((x) => x + 1)}>
          <RefreshCw />
          Refresh
        </button>
      </div>
      {!active ? (
        <p role="status">Loading…</p>
      ) : active.error ? (
        <p role="alert" className="text-danger">
          {active.error}
        </p>
      ) : id || view === "summary" ? (
        info(active.data!.rows[0], !id)
      ) : (
        <>
          <input
            className={input + " max-w-md"}
            aria-label="Search receiving records"
            placeholder="Search this page by item, code or HSN"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {rows.length ? (
            <div className="stockBox">
              <table className="stockTable" aria-label="Receiving records">
                <thead>
                  <tr>
                    {[
                      view === "receipts" ? "Receipt" : "Product code",
                      "Item Name",
                      "HSN",
                      "Quantity",
                      "Units",
                      "Size",
                      view === "receipts" ? "Details" : "Receipts",
                    ].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const rid = value(r, "id") || value(r, "inventory_in_id");
                    const cells = [
                      view === "receipts"
                        ? value(r, "inventory_in_number") || rid
                        : value(r, "product_code"),
                      value(r, "product_name"),
                      value(r, "hsn_code"),
                      numeric(
                        value(r, "quantity") ||
                          value(r, "total_quantity") ||
                          value(r, "total_received_quantity") ||
                          value(r, "total_received"),
                      ),
                      value(r, "unit"),
                      displayValue(r, "size"),
                    ];
                    return (
                      <tr key={i}>
                        {cells.map((v, j) => (
                          <td
                            key={j}
                            data-label={
                              [
                                view === "receipts"
                                  ? "Receipt"
                                  : "Product code",
                                "Item Name",
                                "HSN",
                                "Quantity",
                                "Units",
                                "Size",
                              ][j]
                            }
                          >
                            {v || "—"}
                          </td>
                        ))}
                        <td
                          data-label={
                            view === "receipts" ? "Details" : "Receipts"
                          }
                        >
                          {view === "receipts" ? (
                            <button
                              disabled={!rid}
                              className="text-primary font-medium"
                              onClick={() => open(rid)}
                            >
                              View
                            </button>
                          ) : (
                            value(r, "receipt_count") ||
                            value(r, "total_receipts") ||
                            value(r, "count") ||
                            "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No matching records.</p>
          )}
          {(page > 1 || active.data?.next) && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                className={button}
                disabled={page === 1}
                onClick={() => go(page - 1)}
              >
                Previous
              </button>
              Page {page}
              <button
                className={button}
                disabled={!active.data?.next}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
