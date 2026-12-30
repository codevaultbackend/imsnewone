"use client";
import { useState, useEffect } from "react";
import {
  Plus,
  UsersRound,
  ListFilter,
  Search,
  CalendarDays,
  Printer,
  Download,
} from "lucide-react";
import Shell from "@/components/workspace/Shell";
import type { IMSUser } from "../auth/contracts";
import { employeeMenu, companyName } from "../workspace/userMenu";
import Procurement from "../inventory/Procurement";
import { button, primary, input, panel } from "../inventory/styles";
import { date, totals, state, message, type Detail, type Row } from "./model";
import { list, get } from "./service";
import Editor from "./Editor";
import Document from "./Document";
import s from "./rfq.module.css";
import { api } from "@/config/api";

function invoice(path?: string | null) {
  if (!path) return;
  try {
    const origin = new URL(api.baseUrl()).origin;
    const url = new URL(path, origin);
    if (
      url.origin === origin &&
      url.protocol === "https:" &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {
    return;
  }
}
export default function RFQ({ user }: { user: IMSUser }) {
  const [records, setRecords] = useState<Row[]>(),
    [version, reload] = useState(0),
    [query, search] = useState(""),
    [status, filter] = useState(""),
    [day, setDay] = useState(""),
    [tools, toggle] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [detail, show] = useState<Detail>(),
    [receiving, receive] = useState<Detail>(),
    [creating, create] = useState(false),
    [page, setPage] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    list(user, c.signal)
      .then((rows) => {
        if (!c.signal.aborted) setRecords(rows);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(message(e));
      });
    return () => c.abort();
  }, [user, version]);
  function refresh() {
    setRecords(undefined);
    setPage(0);
    fail("");
    reload((v) => v + 1);
  }
  function back() {
    receive(undefined);
    show(undefined);
    create(false);
    refresh();
    window.scrollTo(0, 0);
  }
  async function open(id: string, grn = false) {
    lock(true);
    fail("");
    try {
      const r = await get(user, id);
      if (grn && !["Approved", "Partial"].includes(state(r)))
        throw Error("RFQ is no longer open for receiving. Refresh the list.");
      if (grn) receive(r);
      else show(r);
      window.scrollTo(0, 0);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  const rows = records?.filter(
    (r) =>
      (!status || state(r) === status) &&
      (!day || (r.createdAt || r.rfqDate)?.slice(0, 10) === day) &&
      [
        r.rfqNumber,
        r.supplierName,
        r.companyName,
        r.branchId,
        r.referenceNumber,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function find(v: string) {
    setPage(0);
    search(v);
  }
  if (receiving)
    return <Procurement user={user} initial={receiving} onBack={back} />;
  return (
    <Shell
      user={user}
      company={companyName(user)}
      items={employeeMenu(user, "rfq")}
      title={user.store_name ? "Store > " + user.store_name : "RFQ"}
      search={
        creating || detail
          ? undefined
          : { query, onQuery: find, placeholder: "Search RFQs" }
      }
    >
      <div className={s.root}>
        {creating ? (
          <Editor user={user} records={records ?? []} back={back} />
        ) : detail ? (
          <>
            <div className={s.bar}>
              <button className={button} onClick={() => show(undefined)}>
                Back to RFQs
              </button>
              <button className={primary} onClick={() => window.print()}>
                <Printer /> Print RFQ
              </button>
            </div>
            <Document data={detail} />
          </>
        ) : (
          <>
            <div className={s.bar}>
              <div>
                <h1 className={s.title}>RFQ</h1>
                <p className={s.sub}>Create &amp; manage RFQs</p>
              </div>
              <button
                className={primary}
                disabled={busy}
                onClick={() => {
                  fail("");
                  create(true);
                  window.scrollTo(0, 0);
                }}
              >
                <Plus />
                Create New RFQ
              </button>
            </div>
            <div className={s.cards}>
              {["Total RFQs", "Converted", "Pending Approvals"].map(
                (label, i) => (
                  <section key={label} className={panel}>
                    <UsersRound />
                    <p>{label}</p>
                    <strong>
                      {records
                        ? i === 0
                          ? records.length
                          : records.filter(
                              (x) =>
                                state(x) ===
                                (i === 1 ? "Purchased" : "Pending"),
                            ).length
                        : "—"}
                    </strong>
                  </section>
                ),
              )}
            </div>
            <div className={s.bar}>
              <label className={s.search}>
                <Search />
                <input
                  type="search"
                  aria-label="Find RFQ"
                  value={query}
                  onChange={(e) => find(e.target.value)}
                  placeholder="Search by RFQ, supplier or store code"
                />
              </label>
              <div className={s.actions}>
                {["Filters", "Date"].map((v, i) => (
                  <button
                    key={v}
                    className={button}
                    aria-expanded={tools === v}
                    onClick={() => toggle(tools === v ? "" : v)}
                  >
                    {i ? <CalendarDays /> : <ListFilter />}
                    {(i ? day : status) || v}
                  </button>
                ))}
              </div>
            </div>
            {(tools || day || status) && (
              <div className={s.actions}>
                {tools === "Filters" && (
                  <select
                    aria-label="Status"
                    value={status}
                    onChange={(e) => {
                      filter(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="">All statuses</option>
                    {[
                      "Approved",
                      "Purchased",
                      "Partial",
                      "Pending",
                      "Rejected",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                )}
                {tools === "Date" && (
                  <label>
                    Created on
                    <input
                      type="date"
                      className={input}
                      value={day}
                      onChange={(e) => {
                        setDay(e.target.value);
                        setPage(0);
                      }}
                    />
                  </label>
                )}
                <button
                  className={button}
                  onClick={() => {
                    filter("");
                    setDay("");
                    toggle("");
                    find("");
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
            {error && (
              <div role="alert" className="text-danger">
                {error}{" "}
                <button className={button} onClick={refresh}>
                  Retry
                </button>
              </div>
            )}
            {!rows ? (
              !error && <p role="status">Loading RFQs…</p>
            ) : !rows.length ? (
              <p className={panel}>No matching RFQs.</p>
            ) : (
              <>
                <div className={s.table}>
                  <div className={s.head}>
                    {[
                      "S No.",
                      "RFQ Number",
                      "Created on",
                      "Items",
                      "Total Quantity",
                      "Supplier",
                      "Status",
                      "Action",
                    ].map((v) => (
                      <span key={v}>{v}</span>
                    ))}
                  </div>
                  {rows.slice(page * 20, page * 20 + 20).map((r, i) => {
                    const st = state(r),
                      grn = ["Approved", "Partial"].includes(st),
                      url = st === "Purchased" && invoice(r.invoiceUrl);
                    return (
                      <div className={s.row} key={r.id}>
                        <span data-label="S No.">{page * 20 + i + 1}</span>
                        <button
                          className="text-left hover:underline"
                          disabled={busy}
                          onClick={() => open(r.id)}
                        >
                          {r.rfqNumber}
                        </button>
                        <span data-label="Created on">
                          {date(r.createdAt || r.rfqDate)}
                        </span>
                        <span data-label="Items">{r.items?.length ?? "—"}</span>
                        <span data-label="Total quantity">
                          {r.items ? totals(r.items) : "—"}
                        </span>
                        <span data-label="Supplier">
                          {r.supplierName || "—"}
                        </span>
                        <span data-label="Status">
                          <em data-state={st}>{st}</em>
                        </span>
                        <div className={s.actions}>
                          {url ? (
                            <>
                              <a
                                className={button}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                View Invoice
                              </a>
                              <a
                                className={button}
                                download
                                href={url}
                                aria-label="Download invoice"
                              >
                                <Download />
                              </a>
                            </>
                          ) : (
                            <button
                              className={button}
                              disabled={busy}
                              onClick={() => open(r.id, grn)}
                            >
                              {grn ? "Fill GRN Details" : "View RFQ"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {rows.length > 20 && (
                  <div className={s.actions}>
                    <button
                      className={button}
                      disabled={!page}
                      onClick={() => setPage(page - 1)}
                    >
                      Previous
                    </button>
                    {page + 1} / {Math.ceil(rows.length / 20)}
                    <button
                      className={button}
                      disabled={(page + 1) * 20 >= rows.length}
                      onClick={() => setPage(page + 1)}
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
