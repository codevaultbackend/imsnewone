"use client";
import { useState, useEffect, useRef } from "react";
import { protectedRequest } from "../auth/session";
import { dateLabel, money, type Scope } from "./model";
import { parseDocuments, documentPath, pdfFile, type Kind } from "./documents";
import Dialog from "@/components/workspace/Dialog";
import { Fields } from "./Register";
const states = {
  PL: ["pending_approval", "approved", "rejected"],
  DC: ["ready_to_dispatch", "dispatched", "delivered", "cancelled"],
  INV: ["final"],
};
export function Documents({
  scope,
  kind,
  so = "",
  query,
  search,
  visit,
}: {
  scope: Scope;
  kind: Kind;
  so?: string;
  query: string;
  search: (s: string) => void;
  visit: (id: string) => void;
}) {
  const [page, go] = useState(1),
    [status, choose] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [version, retry] = useState(0);
  const [result, set] = useState<{
    key: string;
    data?: ReturnType<typeof parseDocuments>;
    error?: string;
  }>();
  const [detail, show] = useState<{ name: string; data: unknown }>(),
    [problem, fail] = useState(""),
    [busy, lock] = useState(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const params = new URLSearchParams();
  if (so) {
    params.set("tab", kind === "INV" ? "invoice" : kind.toLowerCase());
    if (query.trim()) params.set("search", query.trim());
    if (from) params.set("from_date", from);
    if (to) params.set("to_date", to);
  } else {
    params.set("page", String(page));
    params.set("limit", "20");
    if (scope.admin && scope.branch)
      params.set("branch_id", String(scope.branch));
  }
  if (status) params.set("status", status);
  const path =
    (so
      ? "sales/sales-orders/" + so + "/documents"
      : "sales/delivery-challans") +
    "?" +
    params;
  const key = JSON.stringify([path, version, scope]);
  const invalid =
    so && !/^[1-9]\d*$/.test(so)
      ? "Invalid sales order."
      : to && to < from
        ? "Check the date range."
        : "";
  useEffect(() => {
    if (invalid) return;
    const c = new AbortController();
    const timer = setTimeout(
      () =>
        protectedRequest(path, { signal: c.signal })
          .then((r) => parseDocuments(r, scope, kind, so, page))
          .then((data) => {
            if (!c.signal.aborted) set({ key, data });
          })
          .catch((e) => {
            if (!c.signal.aborted) set({ key, error: e.message });
          }),
      250,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [path, scope, key, kind, so, page, invalid]);
  const data = result?.key === key ? result.data : undefined,
    error = invalid || (result?.key === key && result.error);
  async function open(url: string, name: string, download = false) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      if (download) await pdfFile(url, name);
      else {
        const path = documentPath(url);
        if (!path.endsWith("/json")) throw Error("Invalid detail link.");
        const value = await protectedRequest(path);
        if (active.current)
          show({
            name,
            data:
              kind === "INV" &&
              value &&
              typeof value === "object" &&
              "data" in value
                ? value.data
                : value,
          });
      }
    } catch (e) {
      if (active.current)
        fail(e instanceof Error ? e.message : "Unable to open document.");
    } finally {
      if (active.current) lock(false);
    }
  }
  return (
    <div className="stack">
      <div className="actions register-filters">
        {so && (
          <input
            aria-label="Search documents"
            placeholder="Search documents"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        <select
          aria-label="Document status"
          value={status}
          onChange={(e) => {
            choose(e.target.value);
            go(1);
            fail("");
          }}
        >
          <option value="">All statuses</option>
          {states[kind].map((v) => (
            <option key={v} value={v}>
              {v.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        {so && (
          <>
            <label>
              From
              <input
                type="date"
                value={from}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={to}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </>
        )}
        <button
          onClick={() => {
            fail("");
            retry((n) => n + 1);
          }}
        >
          Refresh
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">Loading documents…</p>
      ) : (
        <>
          {!data.rows.length ? (
            <p className="box">No matching documents.</p>
          ) : (
            <div className="gridbox">
              <table className="list register-grid">
                <thead>
                  <tr>
                    {[
                      "Document",
                      "Order",
                      "Customer",
                      "Date",
                      kind === "INV" ? "Value" : "Quantity",
                      "Status",
                      "Actions",
                    ].map((v) => (
                      <th key={v}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((d) => {
                    const name =
                      d.number ||
                      d.dc_number ||
                      d.challan_number ||
                      d.invoice_no ||
                      d.packing_number ||
                      String(d.id);
                    const url = so
                      ? d.view_url
                      : "sales/dc/" + d.packing_list_id + "/json";
                    return (
                      <tr key={d.id}>
                        <td>{name}</td>
                        <td>
                          <button
                            className="plain"
                            onClick={() => visit(String(d.sales_order_id))}
                          >
                            {d.so_number}
                          </button>
                        </td>
                        <td>{d.customer_name}</td>
                        <td data-title="Date">
                          {dateLabel(
                            kind === "INV"
                              ? d.dispatch_date || d.created_at
                              : d.created_at,
                          )}
                        </td>
                        <td data-title={kind === "INV" ? "Value" : "Quantity"}>
                          {kind === "INV"
                            ? money(d.total_amount ?? null)
                            : (d.quantity ?? "—")}
                        </td>
                        <td data-title="Status">
                          {(kind === "PL"
                            ? d.approval_state || d.status
                            : d.status
                          ).replaceAll("_", " ")}
                        </td>
                        <td>
                          <div className="actions">
                            <button
                              disabled={!url || busy}
                              onClick={() => open(url!, name)}
                            >
                              View Details
                            </button>
                            <button
                              disabled={!d.pdf_url || busy}
                              onClick={() => open(d.pdf_url!, name, true)}
                            >
                              PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <footer>
            <span>{data.total} records</span>
            {!so && (
              <div className="actions">
                <button disabled={page === 1} onClick={() => go(page - 1)}>
                  Previous
                </button>
                <button
                  disabled={page >= data.pages}
                  onClick={() => go(page + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </footer>
        </>
      )}
      {detail && (
        <Dialog title={detail.name} close={() => show(undefined)}>
          <div className="sales stack">
            <Fields data={detail.data} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
