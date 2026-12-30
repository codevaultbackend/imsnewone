"use client";
import { useState, useEffect, useRef } from "react";
import { protectedRequest } from "../auth/session";
import Dialog from "@/components/workspace/Dialog";
import { money, dateLabel, type Scope } from "./model";
import { parseRegister, statuses, packable, type Entry } from "./registerModel";
import "./sales.css";
const label = (v: string) =>
  v === "pending"
    ? "Pending Action"
    : v.replaceAll("_", " ").replace(/\b\w/g, (x) => x.toUpperCase());
function Fields({ data }: { data: unknown }) {
  if (Array.isArray(data))
    return (
      <>
        {data.map((v, i) => (
          <div className="box" key={i}>
            <Fields data={v} />
          </div>
        ))}
      </>
    );
  if (data && typeof data === "object")
    return (
      <dl>
        {Object.entries(data).map(([key, value]) => (
          <div key={key}>
            <dt className="text-secondary">{label(key)}</dt>
            <dd>
              <Fields data={value} />
            </dd>
          </div>
        ))}
      </dl>
    );
  return <>{String(data ?? "—")}</>;
}
export default function Register({
  scope,
  kind,
  query,
  search,
  orderId,
  viewLists,
  draft,
}: {
  scope: Scope;
  kind: "SO" | "PL";
  query: string;
  search: (v: string) => void;
  orderId?: string;
  viewLists?: (id: string) => void;
  draft?: (r: Entry) => void;
}) {
  const pl = kind === "PL";
  const [filters, set] = useState({
      status: "",
      from_date: "",
      to_date: "",
      client_id: "",
    }),
    [cursor, move] = useState({ query, page: 1 }),
    [version, refresh] = useState(0);
  const page = cursor.query === query ? cursor.page : 1;
  function go(page: number) {
    move({ query, page });
  }
  if (cursor.query !== query) move({ query, page: 1 });
  const [result, receive] = useState<{
    key: string;
    data?: ReturnType<typeof parseRegister>;
    error?: string;
  }>();
  const [detail, open] = useState<{
      title: string;
      data: unknown;
      row?: Entry;
    }>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const q = new URLSearchParams({ page: String(page), limit: "20" });
  if (query.trim()) q.set("search", query.trim());
  if (pl && scope.admin && scope.branch)
    q.set("branch_id", String(scope.branch));
  if (pl && orderId) q.set("sales_order_id", orderId);
  for (const [k, v] of Object.entries(filters)) if (v) q.set(k, v);
  const path = "sales/" + (pl ? "packing-lists" : "sales-orders") + "?" + q;
  const { admin, branch, company } = scope;
  const key = JSON.stringify([path, version, admin, branch, company]);
  const invalid =
    filters.to_date && filters.from_date > filters.to_date
      ? "End date must follow start date."
      : query.trim().length > 150
        ? "Enter at most 150 characters."
        : "";
  useEffect(() => {
    if (invalid) return;
    const c = new AbortController();
    const timer = setTimeout(
      () =>
        protectedRequest(path, { signal: c.signal })
          .then((raw) =>
            parseRegister(raw, kind, { admin, branch, company }, page),
          )
          .then((data) => {
            if (!c.signal.aborted) receive({ key, data });
          })
          .catch(() => {
            if (!c.signal.aborted)
              receive({
                key,
                error: "Unable to verify this page. Check access or retry.",
              });
          }),
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [invalid, key, path, kind, admin, branch, company, page, query]);
  const data = result?.key === key ? result.data : undefined;
  const problem = invalid || (result?.key === key && result.error);
  async function action(
    r: Entry,
    op: "view" | "pdf" | "approve" | "reject" | "pack",
  ) {
    if (controller.current) return;
    if (
      (op === "approve" || op === "reject") &&
      !window.confirm(label(op) + " this packing list?")
    )
      return;
    const c = new AbortController();
    controller.current = c;
    lock(true);
    fail("");
    try {
      const id = r.id;
      const decision = op === "approve" || op === "reject";
      const url = decision
        ? "sales/packing-lists/" + id + "/" + op
        : op === "pack"
          ? "sales/sales-orders/" + id + "/packing-form"
          : "sales/pl/" + id + "/" + (op === "pdf" ? "pdf" : "json");
      const raw = await protectedRequest(url, {
        signal: c.signal,
        method: decision ? "PATCH" : "GET",
        responseType: op === "pdf" ? "blob" : undefined,
      });
      if (c.signal.aborted) return;
      if (
        raw &&
        typeof raw === "object" &&
        "success" in raw &&
        raw.success === false
      )
        throw Error();
      if (decision) {
        refresh((n) => n + 1);
        return;
      }
      if (op === "pdf") {
        if (
          !(raw instanceof Blob) ||
          (await raw.slice(0, 5).text()) !== "%PDF-"
        )
          throw Error();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(raw);
        a.download = "PL-" + id + ".pdf";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      } else
        open({
          title:
            op === "pack" ? "Packing form · " + r.so_number : "Packing list",
          data: raw,
          row: op === "pack" ? r : undefined,
        });
    } catch {
      if (!c.signal.aborted)
        fail("Request failed. Check the document and your permissions.");
    } finally {
      controller.current = null;
      lock(false);
    }
  }
  return (
    <div className="sales stack">
      <div className="actions register-filters">
        <input
          type="search"
          maxLength={150}
          aria-label="Search records"
          placeholder={
            pl ? "Search packing lists" : "Search orders or customers"
          }
          value={query}
          onChange={(e) => {
            search(e.target.value);
            go(1);
          }}
        />
        <select
          aria-label="Record status"
          value={filters.status}
          onChange={(e) => {
            set({ ...filters, status: e.target.value });
            go(1);
          }}
        >
          <option value="">All statuses</option>
          {statuses[kind].map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
        {pl && (
          <>
            {(["from_date", "to_date", "client_id"] as const).map((k) => (
              <label key={k}>
                {label(k)}{" "}
                <input
                  type={k === "client_id" ? "number" : "date"}
                  min={k === "client_id" ? 1 : undefined}
                  value={filters[k]}
                  onChange={(e) => {
                    set({ ...filters, [k]: e.target.value });
                    go(1);
                  }}
                />
              </label>
            ))}
            {orderId && (
              <button onClick={() => viewLists?.("")}>All packing lists</button>
            )}
          </>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {problem ? (
        <div role="alert">
          {problem}
          {!invalid && (
            <button onClick={() => refresh((n) => n + 1)}>Retry</button>
          )}
        </div>
      ) : !data ? (
        <p role="status">Loading records…</p>
      ) : (
        <>
          <div className="gridbox">
            <table className="list register-grid">
              <thead>
                <tr>
                  {[
                    pl ? "Packing list" : "Sales order",
                    "Customer",
                    "Created",
                    pl ? "Packages" : "Order value",
                    "Products",
                    "Status",
                    "Actions",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => {
                  const list = "packing_number" in r;
                  return (
                    <tr key={r.id}>
                      <td>
                        {list ? r.packing_number : r.so_number}
                        <small>{list ? r.so_number : r.quotation_no}</small>
                      </td>
                      <td>
                        {r.customer_name}
                        <small>
                          {list ? r.branch_name : r.customer_po_number}
                        </small>
                      </td>
                      <td data-title="Date">{dateLabel(r.created_at)}</td>
                      <td data-title={list ? "Packages" : "Value"}>
                        {list ? r.total_packages : money(r.total_amount)}
                      </td>
                      <td data-title="Products">{r.total_products}</td>
                      <td data-title="Status">
                        {list ? r.status_label : label(r.status)}
                      </td>
                      <td>
                        <div className="actions">
                          {list ? (
                            <>
                              {r.can_view_pl && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "view")}
                                >
                                  View PL
                                </button>
                              )}
                              {r.can_download_pl && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "pdf")}
                                >
                                  PDF
                                </button>
                              )}
                              {admin && r.can_approve && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "approve")}
                                >
                                  Approve
                                </button>
                              )}
                              {admin && r.can_reject && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "reject")}
                                >
                                  Reject
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() =>
                                  open({ title: r.so_number, data: r })
                                }
                              >
                                View Details
                              </button>
                              {!admin && packable(r) && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "pack")}
                                >
                                  Create PL
                                </button>
                              )}
                              {r.total_packing_lists > 0 && (
                                <button
                                  onClick={() => viewLists?.(String(r.id))}
                                >
                                  View PL
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!data.rows.length && <p>No matching records.</p>}
          <footer>
            <span>
              {data.pagination.total} records · Page {page}
            </span>
            <div className="actions">
              <button disabled={page === 1} onClick={() => go(page - 1)}>
                Previous
              </button>
              <button
                disabled={page >= data.pagination.totalPages}
                onClick={() => go(page + 1)}
              >
                Next
              </button>
            </div>
          </footer>
        </>
      )}
      {detail && (
        <Dialog title={detail.title} close={() => open(undefined)}>
          <div className="sales stack">
            <Fields data={detail.data} />
            {detail.row && draft && (
              <>
                <p>
                  Draft only. This does not submit a packing list for approval.
                </p>
                <button
                  onClick={() => {
                    draft(detail.row!);
                    open(undefined);
                  }}
                >
                  Prepare draft
                </button>
              </>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
