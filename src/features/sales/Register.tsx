"use client";
import { useState, useEffect, useRef } from "react";
import { protectedRequest } from "../auth/session";
import Dialog from "@/components/workspace/Dialog";
import { money, dateLabel, type Scope } from "./model";
import { parseRegister, statuses, packable, type Entry } from "./registerModel";
import "./sales.css";
import { detailSO, pdfFile, documentPath } from "./documents";
import { z } from "zod";
const label = (v: string) =>
  v === "pending"
    ? "Pending Action"
    : v.replaceAll("_", " ").replace(/\b\w/g, (x) => x.toUpperCase());
export function Fields({ data }: { data: unknown }) {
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
  visit,
  draft,
}: {
  scope: Scope;
  kind: "SO" | "PL";
  query: string;
  search: (v: string) => void;
  orderId?: string;
  visit?: (id: string) => void;
  viewLists?: (id: string) => void;
  draft?: (r: Entry) => void;
}) {
  const [notice, notify] = useState(""),
    [issued, issue] = useState<{ id: number; url?: string; html?: string }>(),
    [preview, display] = useState("");
  const [reason, explain] = useState(""),
    [reject, ask] = useState<Entry>();
  const [queue, toggle] = useState(false);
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
  const pending =
    pl &&
    scope.admin &&
    queue &&
    !query &&
    !filters.status &&
    !filters.client_id &&
    !filters.from_date &&
    !filters.to_date &&
    !orderId;
  const path = pending
    ? "sales/packing-lists/pending?" + q
    : "sales/" + (pl ? "packing-lists" : "sales-orders") + "?" + q;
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
          .catch((e) => {
            if (!c.signal.aborted)
              receive({
                key,
                error:
                  e instanceof z.ZodError
                    ? "Unexpected response format. Refresh or check the endpoint."
                    : e.message,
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
    op:
      | "details"
      | "confirm"
      | "html"
      | "dc"
      | "dcPdf"
      | "view"
      | "pdf"
      | "approve"
      | "reject"
      | "pack",
  ) {
    if (controller.current) return;
    if (op === "approve" || op === "reject") {
      if (
        !scope.admin ||
        !("packing_number" in r) ||
        r.approval_state !== "pending_approval" ||
        (op === "approve"
          ? !r.can_approve
          : r.can_reject === false || (!r.can_reject && !pending))
      )
        return;
    }
    if (
      op === "approve" &&
      !window.confirm(
        "Approve this packing list and generate the delivery challan?",
      )
    )
      return;
    if (
      op === "confirm" &&
      !window.confirm("Confirm this sales order for packing?")
    )
      return;
    if (op === "reject" && (!reason.trim() || reason.trim().length > 500))
      return;
    notify("");
    issue(undefined);
    const c = new AbortController();
    controller.current = c;
    lock(true);
    fail("");
    try {
      const id = r.id;
      if (op === "details") {
        const data = await detailSO(String(id), scope);
        if (!c.signal.aborted) open({ title: r.so_number, data });
        return;
      }
      if (op === "confirm") {
        await protectedRequest(
          "sales/sales-orders/" + id + "/actions/confirm",
          { method: "PATCH", data: {}, signal: c.signal },
        );
        notify("Confirmation accepted. Refreshing orders.");
        refresh((n) => n + 1);
        return;
      }
      if (op === "dcPdf") {
        await pdfFile("sales/dc/" + id + "/pdf", "DC-PL-" + id);
        return;
      }
      if (op === "html") {
        await html("sales/pl/" + id + "/html");
        return;
      }
      const decision = op === "approve" || op === "reject";
      const url = decision
        ? "sales/packing-lists/" + id + "/" + op
        : op === "pack"
          ? "sales/sales-orders/" + id + "/packing-form"
          : op === "dc"
            ? "sales/dc/" + id + "/json"
            : "sales/pl/" + id + "/" + (op === "pdf" ? "pdf" : "json");
      const raw = await protectedRequest(url, {
        signal: c.signal,
        method: decision ? "PATCH" : "GET",
        data: decision
          ? op === "reject"
            ? { reason: reason.trim() }
            : {}
          : undefined,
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
        const out = z
          .object({
            success: z.literal(true),
            message: z.string().optional(),
            delivery_challan: z
              .object({
                packing_list_id: z.number(),
                challan_number: z.string(),
              })
              .nullish(),
            pdf_url: z.string().nullish(),
            preview_url: z.string().nullish(),
          })
          .parse(raw);
        if (out.delivery_challan && out.delivery_challan.packing_list_id !== id)
          throw Error("Delivery challan mismatch. Refresh before retrying.");
        if (out.delivery_challan)
          issue({
            id,
            url: out.pdf_url || "sales/dc/" + id + "/pdf",
            html: out.preview_url || "sales/dc/" + id + "/html",
          });
        notify(
          [
            out.message || "Decision accepted",
            out.delivery_challan?.challan_number,
          ]
            .filter(Boolean)
            .join(" · "),
        );
        ask(undefined);
        explain("");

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
            op === "pack"
              ? "Packing form · " + r.so_number
              : op === "dc"
                ? "Delivery challan"
                : "Packing list",
          data: raw,
          row: op === "pack" ? r : undefined,
        });
    } catch (e) {
      if (!c.signal.aborted)
        fail(
          e instanceof Error && !(e instanceof z.ZodError) && e.message
            ? e.message
            : "Request failed. Check the record before retrying.",
        );
    } finally {
      controller.current = null;
      lock(false);
    }
  }
  async function html(url: string) {
    try {
      const path = documentPath(url);
      if (!path.endsWith("/html")) throw Error();
      const value = await protectedRequest(path);
      if (typeof value !== "string") throw Error();
      display(value);
    } catch {
      fail("HTML preview unavailable. Try the PDF.");
    }
  }
  return (
    <div className="sales stack">
      {pl && admin && !orderId && (
        <button
          className="self-start"
          onClick={() => {
            toggle(!queue);
            set({ status: "", client_id: "", from_date: "", to_date: "" });
            search("");
            go(1);
            fail("");
          }}
        >
          {queue ? "All packing lists" : "Pending approvals"}
        </button>
      )}
      {notice && (
        <div role="status" className="actions">
          {notice}
          {issued?.url && (
            <button
              onClick={() =>
                pdfFile(issued.url!, "DC-" + issued.id).catch((e) =>
                  fail(e.message),
                )
              }
            >
              DC PDF
            </button>
          )}
          {issued?.html && (
            <button onClick={() => html(issued.html!)}>Preview DC</button>
          )}
        </div>
      )}
      {preview && (
        <Dialog title="Document preview" close={() => display("")}>
          <iframe
            sandbox=""
            className="w-full h-[60vh]"
            title="Preview"
            srcDoc={
              '<meta http-equiv="Content-Security-Policy" content="default-src data: blob:; style-src &apos;unsafe-inline&apos;">' +
              preview
            }
          />
        </Dialog>
      )}
      {reject && (
        <Dialog
          title="Reject packing list"
          close={() => {
            ask(undefined);
            explain("");
            fail("");
          }}
        >
          <div className="sales stack">
            <label>
              Reason
              <textarea
                className="block border w-full p-3"
                required
                maxLength={500}
                value={reason}
                onChange={(e) => explain(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              disabled={busy || !reason.trim()}
              onClick={() => action(reject, "reject")}
            >
              Submit rejection
            </button>
          </div>
        </Dialog>
      )}
      {!pending && (
        <>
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
                  <button onClick={() => viewLists?.("")}>
                    All packing lists
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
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
                        {list
                          ? label(
                              r.approval_state || r.status_label || r.status,
                            )
                          : label(r.status)}
                        {list && (r.decision_reason || r.rejection_reason) && (
                          <small>
                            {r.decision_reason || r.rejection_reason}
                          </small>
                        )}
                      </td>
                      <td>
                        <div className="actions">
                          {list ? (
                            <>
                              {r.can_view_pl !== false && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "view")}
                                >
                                  View PL
                                </button>
                              )}
                              {r.can_download_pl !== false && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "pdf")}
                                >
                                  PDF
                                </button>
                              )}
                              {r.can_view_pl !== false && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "html")}
                                >
                                  Preview
                                </button>
                              )}
                              {r.approval_state === "approved" &&
                                r.delivery_challan_id != null && (
                                  <>
                                    <button
                                      disabled={busy}
                                      onClick={() => action(r, "dc")}
                                    >
                                      View DC
                                    </button>
                                    <button
                                      disabled={busy}
                                      onClick={() => action(r, "dcPdf")}
                                    >
                                      DC PDF
                                    </button>
                                    <button
                                      disabled={busy}
                                      onClick={() =>
                                        html("sales/dc/" + r.id + "/html")
                                      }
                                    >
                                      Preview DC
                                    </button>
                                  </>
                                )}
                              {visit && (
                                <button
                                  onClick={() =>
                                    visit(String(r.sales_order_id))
                                  }
                                >
                                  Documents
                                </button>
                              )}
                              {admin &&
                                r.approval_state === "pending_approval" &&
                                r.can_approve && (
                                  <button
                                    disabled={busy}
                                    onClick={() => action(r, "approve")}
                                  >
                                    Approve
                                  </button>
                                )}
                              {admin &&
                                r.approval_state === "pending_approval" &&
                                (r.can_reject ?? pending) && (
                                  <button
                                    disabled={busy}
                                    onClick={() => {
                                      fail("");
                                      ask(r);
                                    }}
                                  >
                                    Reject
                                  </button>
                                )}
                            </>
                          ) : (
                            <>
                              <button
                                disabled={busy}
                                onClick={() => action(r, "details")}
                              >
                                View Details
                              </button>
                              <button
                                onClick={() =>
                                  pdfFile(
                                    "sales/sales-orders/" + r.id + "/pdf",
                                    r.so_number,
                                  ).catch((e) => fail(e.message))
                                }
                              >
                                PDF
                              </button>
                              {visit && (
                                <button onClick={() => visit(String(r.id))}>
                                  Documents
                                </button>
                              )}
                              {!admin && r.status === "pending" && (
                                <button
                                  disabled={busy}
                                  onClick={() => action(r, "confirm")}
                                >
                                  Confirm SO
                                </button>
                              )}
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
