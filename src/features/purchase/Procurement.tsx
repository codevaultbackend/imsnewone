"use client";
import { useState, useEffect } from "react";
import {
  UsersRound,
  Search,
  CalendarDays,
  ListFilter,
  ArrowUpFromLine,
  Plus,
  Printer,
} from "lucide-react";
import Shell from "@/components/workspace/Shell";
import { employeeMenu, companyName } from "../workspace/userMenu";
import { type IMSUser } from "../auth/contracts";
import { button, primary, input, panel } from "../inventory/styles";
import { date, message, type Detail } from "../rfq/model";
import { get } from "../rfq/service";
import Editor from "../rfq/Editor";
import Document from "../rfq/Document";
import {
  type Data,
  type Preview,
  object,
  arr,
  text,
  read,
  listing,
  scoped,
  uuid,
  preview,
  canConvert,
  canEdit,
  download,
} from "./api";
import { lifecycle, purchased, receiptsFor, norm } from "./lifecycle";
import { Details, Grid, Invoice } from "./common";
import Draft from "./Draft";
import Receive from "./Receive";
import Actions from "./Actions";
import { History, AllInvoices, invoiceData, purchasePath } from "./History";
import r from "../rfq/rfq.module.css";
import s from "./purchase.module.css";
type View = "rfq" | "grn" | "purchase";
type Screen =
  | { type: "new" }
  | { type: "rfq"; data: Detail }
  | { type: "receive"; rfq: Detail; data: Preview }
  | { type: "grn" | "purchase" | "convert"; data: Data; id: string };
type Result = Awaited<ReturnType<typeof listing>>;
const titles = {
  rfq: "RFQ",
  grn: "Goods Received Notes (GRN)",
  purchase: "Purchase History",
};
const cards = {
  rfq: [
    ["Total RFQs", "totalRFQs"],
    ["Converted", "convertedRFQs"],
    ["Pending Approvals", "pendingRFQs"],
  ],
  grn: [
    ["Total GRNs", "totalGRNs"],
    ["Approved", "approvedGRNs"],
    ["Pending", "pendingGRNs"],
  ],
  purchase: [
    ["Total Suppliers", "totalSuppliers"],
    ["Total Invoices", "totalInvoices"],
    ["Purchase Return", "purchaseReturns"],
  ],
};
function csv(rows: Data[]) {
  const cells = [
    ["Supplier", "Code", "Invoices", "Total purchase value", "Latest invoice"],
    ...rows.map((v) => [
      v.supplierName,
      v.supplierCode,
      v.totalInvoices,
      v.totalPurchaseValue,
      v.recentInvoiceDate,
    ]),
  ];
  const body = cells
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            text(x, "")
              .replace(/^([\s]*[=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  download(
    new Blob(["\ufeff", body], { type: "text/csv" }),
    "purchase-history-page.csv",
  );
}
export default function Procurement({
  user,
  view,
}: {
  user: IMSUser;
  view: View;
}) {
  const [draft, prepare] = useState<"return" | "supplier">();
  const [screen, show] = useState<Screen>(),
    [data, load] = useState<Result>(),
    [error, fail] = useState(""),
    [notice, say] = useState(""),
    [busy, lock] = useState(false),
    [version, update] = useState(0),
    [edit, editing] = useState(false);
  const [query, search] = useState(""),
    [filter, toggle] = useState(""),
    [status, choose] = useState(""),
    [receiving, receive] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [page, move] = useState(1),
    [supplier, all] = useState("");
  const rfq = view === "rfq",
    grn = view === "grn",
    purchase = view === "purchase",
    canBuy = user.permissions.purchase;
  useEffect(() => {
    const c = new AbortController();
    const t = setTimeout(
      async () => {
        if (from && to && to < from) {
          fail("End date must be on or after start date.");
          return;
        }
        const q = new URLSearchParams({
          page: String(supplier ? 1 : page),
          limit: "10",
        });
        if (query.trim()) q.set("search", query.trim());
        if (status) q.set(purchase ? "supplierCode" : "approvalStatus", status);
        if (receiving) q.set("receivingStatus", receiving);
        if (from) q.set("fromDate", from);
        if (to) q.set("toDate", to);
        if (supplier) {
          q.set("supplierCode", supplier);
          q.set("invoicePage", String(page));
          q.set("invoiceLimit", "10");
        }
        try {
          const result = await listing(
            user,
            view === "purchase"
              ? "purchases"
              : view === "grn"
                ? "grns"
                : "rfqs",
            q,
            c.signal,
          );
          if (view === "rfq") {
            try {
              result.rows = await receiptsFor(user, result.rows, c.signal);
            } catch {
              if (!c.signal.aborted) {
                result.rows = result.rows.map((row) => ({
                  ...row,
                  linksUnavailable: true,
                }));
                fail(
                  "GRN links could not be verified. Refresh before receiving or converting.",
                );
              }
            }
          }
          if (!c.signal.aborted) load(result);
        } catch (e) {
          if (!c.signal.aborted) fail(message(e));
        }
      },
      query ? 300 : 0,
    );
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [
    user,
    view,
    query,
    status,
    receiving,
    from,
    to,
    page,
    supplier,
    version,
    purchase,
  ]);
  function reset(p = 1) {
    fail("");
    load(undefined);
    move(p);
    update((x) => x + 1);
  }
  function find(q: string) {
    say("");
    search(q);
    reset();
  }
  function clear() {
    choose("");
    receive("");
    start("");
    end("");
    toggle("");
    find("");
  }
  function invoices(code: string) {
    all(code);
    clear();
  }
  function back(msg = "") {
    show(undefined);
    editing(false);
    say(msg);
    fail("");
    if (msg || screen?.type === "receive") reset();
    window.scrollTo(0, 0);
  }
  async function open(
    type: "rfq" | "receive" | "convert" | "grn" | "purchase",
    row: Data,
  ) {
    lock(true);
    fail("");
    say("");
    try {
      const id = uuid(row.id ?? row.grnId);
      if (type === "rfq") show({ type, data: await get(user, id) });
      else if (type === "receive") {
        if (!(canBuy || user.permissions.sales) || !eligible(row))
          throw Error("Receiving unavailable.");
        const [rfq, raw] = await Promise.all([
          get(user, id),
          read(user, "/api/rfq/" + id + "/grn-preview"),
        ]);
        const data = preview.parse(raw);
        if (
          data.rfqId !== id ||
          norm(rfq.approvalStatus) !== "approved" ||
          !data.items.some((x) => x.availableQuantity > 0)
        )
          throw Error("This RFQ is not available for receiving.");
        show({ type, rfq, data });
      } else if (type === "purchase") {
        const d = invoiceData(await read(user, purchasePath(user, id)));
        if ((d.invoiceId ?? d.grnId ?? id) !== id)
          throw Error("Invoice mismatch.");
        show({ type, data: scoped(user, d), id });
      } else {
        const raw = await read(user, "/api/grn/" + id),
          d = scoped(user, object(raw.grn ?? raw));
        if ((d.id ?? d.grnId) !== id) throw Error("GRN mismatch.");
        if (
          type === "convert" &&
          (!canConvert(user, row) ||
            norm(d.approvalStatus) !== "approved" ||
            d.inventoryPosted !== true ||
            d.purchaseStatus !== "not_converted" ||
            object(d.actions).canConvertToPurchase === false)
        )
          throw Error("Conversion unavailable.");
        show({ type, data: { ...row, ...d }, id });
      }
      window.scrollTo(0, 0);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  function eligible(v: Data) {
    return lifecycle(v).fill && (canBuy || user.permissions.sales);
  }
  const rows = data?.rows ?? [],
    summary = data?.summary ?? {},
    vendor = rows.find((x) => x.supplierCode === supplier),
    list = supplier ? arr(vendor?.invoices) : rows;
  const count = Number(
    supplier
      ? (object(vendor?.invoicePagination).totalPages ??
          data?.invoicePagination.totalPages ??
          Math.ceil(Number(vendor?.totalInvoices ?? 0) / 10))
      : (data?.pagination.totalPages ?? 1),
  );
  const action = (v: Data) => {
    const a = object(v.actions),
      id = text(v.id ?? v.grnId);
    if (rfq) {
      if (v.linksUnavailable)
        return (
          <button className={button} onClick={() => reset(page)}>
            Retry GRNs
          </button>
        );
      const { receipts } = lifecycle(v);
      return (
        <div className={s.group}>
          {eligible(v) && (
            <button className={button} onClick={() => open("receive", v)}>
              Fill GRN Details
            </button>
          )}
          {(canBuy || user.permissions.inventory) &&
            receipts.map((g) => {
              const flags = object(g.actions),
                gid = text(g.id ?? g.grnId);
              const view = flags.canViewInvoice === true,
                save = flags.canDownload === true;
              return (
                <div className={s.group} key={gid}>
                  {receipts.length > 1 && (
                    <small>{text(g.grnNumber, gid)}</small>
                  )}
                  {(view || save) && (
                    <Invoice id={gid} view={view} save={save} />
                  )}
                  {canConvert(user, g) && (
                    <button
                      className={button}
                      onClick={() => open("convert", g)}
                    >
                      Convert Purchase
                    </button>
                  )}
                  {flags.canViewPurchase === true && (
                    <button
                      className={button}
                      onClick={() => open("purchase", g)}
                    >
                      View Purchase
                    </button>
                  )}
                  {flags.canView !== false &&
                    !view &&
                    !save &&
                    !purchased(g) && (
                      <button className={button} onClick={() => open("grn", g)}>
                        View GRN
                      </button>
                    )}
                </div>
              );
            })}
          {!eligible(v) && !receipts.length && a.canOpen !== false && (
            <button className={button} onClick={() => open("rfq", v)}>
              View RFQ
            </button>
          )}
        </div>
      );
    }
    return (
      <div className={s.group}>
        {norm(v.approvalStatus) === "pending" && (
          <span className={s.badge}>Pending Approval</span>
        )}
        {norm(v.approvalStatus) === "rejected" && (
          <span className="text-danger">Rejected</span>
        )}
        {(a.canViewInvoice === true || a.canDownload === true) && (
          <Invoice
            id={id}
            view={a.canViewInvoice === true}
            save={a.canDownload === true}
          />
        )}
        {canConvert(user, v) && (
          <button className={button} onClick={() => open("convert", v)}>
            Convert Purchase
          </button>
        )}
        {a.canViewPurchase === true && (
          <button className={button} onClick={() => open("purchase", v)}>
            View Purchase
          </button>
        )}
      </div>
    );
  };
  const openInvoice = (id: string) => open("purchase", { id });
  const title = supplier ? "All Invoices" : titles[view];
  return (
    <Shell
      user={user}
      title={
        "Store > " +
        (user.store_name || user.branch_name || user.branch_id || "Unassigned")
      }
      items={employeeMenu(user, view)}
      company={companyName(user)}
      search={
        !screen && !draft
          ? { query, onQuery: find, placeholder: "Search records" }
          : undefined
      }
    >
      <div className={r.root + " " + s.root}>
        {purchase && canBuy && draft ? (
          <Draft kind={draft} rows={rows} back={() => prepare(undefined)} />
        ) : screen?.type === "new" ? (
          <Editor
            user={user}
            records={rows.map((x) => ({
              id: text(x.id),
              supplierName: text(x.supplierName, ""),
              billingAddress: text(x.billingAddress, ""),
              supplierGstin: text(x.supplierGstin, ""),
            }))}
            back={() => {
              back();
              reset();
            }}
          />
        ) : screen?.type === "receive" ? (
          <Receive
            data={screen.data}
            rfq={screen.rfq}
            back={() => back()}
            done={() => {
              back("GRN submitted for approval.");
            }}
          />
        ) : screen?.type === "rfq" ? (
          <>
            <div className={r.bar}>
              <button className={button} onClick={() => back()}>
                Back to RFQs
              </button>
              <div className={r.actions}>
                {canEdit(user, screen.data) && (
                  <button className={button} onClick={() => editing(true)}>
                    Edit RFQ
                  </button>
                )}
                <button className={primary} onClick={() => window.print()}>
                  <Printer />
                  Print RFQ
                </button>
              </div>
            </div>
            <Document data={screen.data} />
            {edit && (
              <Actions
                edit
                data={screen.data}
                id={screen.data.id}
                close={() => editing(false)}
                done={back}
              />
            )}
          </>
        ) : screen && screen.type !== "convert" ? (
          <>
            <div className={r.bar}>
              <h1 className={r.title}>
                {screen.type === "purchase"
                  ? "Purchase Details"
                  : "GRN Details"}
              </h1>
              <button className={button} onClick={() => back()}>
                Back
              </button>
            </div>
            <Details d={screen.data} />
            <Invoice
              id={screen.id}
              view={
                screen.type === "purchase" ||
                object(screen.data.actions).canViewInvoice === true
              }
              save={
                screen.type === "purchase" ||
                object(screen.data.actions).canDownload === true
              }
            />
          </>
        ) : (
          <>
            <div className={r.bar}>
              <div>
                <h1 className={r.title}>{title}</h1>
                {rfq && <p className={r.sub}>Create &amp; manage RFQs</p>}
              </div>
              {rfq && canBuy && (
                <button
                  className={primary}
                  onClick={() => show({ type: "new" })}
                >
                  <Plus />
                  Create New RFQ
                </button>
              )}
              {supplier && (
                <button className={button} onClick={() => invoices("")}>
                  Back to Purchase
                </button>
              )}
            </div>
            {!supplier && (
              <div
                className={r.cards + " " + s.cards + " ims-ledger"}
                data-kind={view}
              >
                {cards[view].map(([label, key], i) => {
                  const val =
                    summary[key] ??
                    (key === "convertedRFQs"
                      ? (summary.converted ??
                        summary.purchasedRFQs ??
                        (Number(data?.pagination.total) === rows.length &&
                        rows.length &&
                        !query &&
                        !status &&
                        !receiving &&
                        !from &&
                        !to &&
                        rows.every((v) => !v.linksUnavailable)
                          ? rows.filter(
                              (v) => lifecycle(v).label === "Purchased",
                            ).length
                          : undefined))
                      : undefined) ??
                    summary[key.replace("GRNs", "Grns")] ??
                    (grn
                      ? summary[["total", "approved", "pending"][i]]
                      : undefined);
                  return (
                    <section key={key} className={panel}>
                      <UsersRound />
                      <p>{label}</p>
                      <div className={r.bar}>
                        <strong>
                          {typeof val === "number"
                            ? val.toLocaleString("en-IN")
                            : text(val)}
                        </strong>
                        {purchase && canBuy && i !== 1 && (
                          <button
                            className={button}
                            onClick={() => {
                              prepare(i ? "return" : "supplier");
                              window.scrollTo(0, 0);
                            }}
                            title="Prepare a local draft"
                          >
                            {i ? "Create Return" : "Add Supplier"}
                          </button>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
            <div
              className={r.bar + " " + s.toolbar}
              data-history={purchase && !supplier}
            >
              {purchase && !supplier && (
                <h2 className={r.heading + " mr-auto"}>
                  Vendor-wise Purchase History
                </h2>
              )}
              <label className={r.search}>
                <Search />
                <input
                  type="search"
                  aria-label="Search table"
                  value={query}
                  placeholder={
                    purchase
                      ? "Search supplier or invoice"
                      : "Search by number or supplier"
                  }
                  onChange={(e) => find(e.target.value)}
                />
              </label>
              <div className={r.actions}>
                <button
                  className={button}
                  onClick={() => toggle(filter === "filters" ? "" : "filters")}
                >
                  <ListFilter /> Filters
                </button>
                <button
                  className={button}
                  onClick={() => toggle(filter === "date" ? "" : "date")}
                >
                  <CalendarDays /> Date
                </button>
                {purchase && !supplier && (
                  <button
                    title="Export this page as CSV"
                    disabled={!rows.length}
                    className={primary}
                    onClick={() => csv(rows)}
                  >
                    <ArrowUpFromLine />
                    Export
                  </button>
                )}
              </div>
            </div>
            {(filter || status || from || to || receiving) && (
              <div className={r.actions}>
                {filter === "filters" &&
                  (purchase ? (
                    supplier ? (
                      <label>
                        Invoice search
                        <input
                          className={input}
                          value={query}
                          onChange={(e) => find(e.target.value)}
                        />
                      </label>
                    ) : (
                      <label>
                        Supplier code
                        <input
                          className={input}
                          value={status}
                          onChange={(e) => {
                            choose(e.target.value);
                            reset();
                          }}
                        />
                      </label>
                    )
                  ) : (
                    <>
                      <select
                        aria-label="Approval status"
                        value={status}
                        onChange={(e) => {
                          choose(e.target.value);
                          reset();
                        }}
                      >
                        <option value="">All approvals</option>
                        {["pending", "approved", "rejected"].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                      {rfq && (
                        <select
                          aria-label="Receiving status"
                          value={receiving}
                          onChange={(e) => {
                            receive(e.target.value);
                            reset();
                          }}
                        >
                          <option value="">All receipts</option>
                          {["pending", "partially_received", "completed"].map(
                            (x) => (
                              <option key={x}>{x}</option>
                            ),
                          )}
                        </select>
                      )}
                    </>
                  ))}
                {filter === "date" && (
                  <>
                    <label>
                      From
                      <input
                        type="date"
                        className={input}
                        value={from}
                        onChange={(e) => {
                          start(e.target.value);
                          reset();
                        }}
                      />
                    </label>
                    <label>
                      To
                      <input
                        type="date"
                        className={input}
                        value={to}
                        onChange={(e) => {
                          end(e.target.value);
                          reset();
                        }}
                      />
                    </label>
                  </>
                )}
                <button className={button} onClick={clear}>
                  Clear filters
                </button>
              </div>
            )}
            {notice && <p role="status">{notice}</p>}
            {error && (
              <p role="alert">
                {error}{" "}
                <button className={button} onClick={() => reset(page)}>
                  Refresh
                </button>
              </p>
            )}
            {!data ? (
              !error && <p role="status">Loading…</p>
            ) : !list.length ? (
              <p className={panel}>No matching records.</p>
            ) : (
              <fieldset disabled={busy} className="min-w-0">
                {supplier ? (
                  <AllInvoices
                    rows={list}
                    offset={(page - 1) * 10}
                    open={openInvoice}
                  />
                ) : purchase ? (
                  <History
                    user={user}
                    rows={rows}
                    all={invoices}
                    open={openInvoice}
                  />
                ) : (
                  <Grid
                    layout={view}
                    labels={[
                      "S No.",
                      rfq ? "RFQ Number" : "GRN Number",
                      "Created on",
                      "Items",
                      "Total Quantity",
                      "Supplier",
                      ...(rfq ? ["Status"] : []),
                      "Action",
                    ]}
                    rows={rows.map((v, i) => {
                      const a = object(v.actions),
                        itemCount = Array.isArray(v.items)
                          ? v.items.length
                          : (v.items ?? v.itemCount ?? v.totalItems),
                        number = text(rfq ? v.rfqNumber : v.grnNumber),
                        enabled = rfq
                          ? a.canOpen !== false
                          : a.canView === true;
                      return [
                        (page - 1) * 10 + i + 1,
                        enabled ? (
                          <button
                            className="hover:underline text-left"
                            title={rfq ? "View RFQ" : "View GRN"}
                            onClick={() => open(rfq ? "rfq" : "grn", v)}
                            key={number}
                          >
                            {number}
                          </button>
                        ) : (
                          number
                        ),
                        date(
                          text(
                            v.createdAt ??
                              v.createdOn ??
                              v.rfqDate ??
                              v.receivingDate,
                          ),
                        ),
                        text(itemCount) +
                          (Number(itemCount) === 1 ? " item" : " items"),
                        text(v.totalQuantity) + " " + text(v.uom, ""),
                        text(v.supplierName),
                        ...(rfq
                          ? [
                              <span
                                key="status"
                                className={s.badge}
                                data-state={
                                  v.linksUnavailable
                                    ? "Unverified"
                                    : lifecycle(v).label
                                }
                              >
                                {v.linksUnavailable
                                  ? "Unverified"
                                  : lifecycle(v).label}
                              </span>,
                            ]
                          : []),
                        action(v),
                      ];
                    })}
                  />
                )}
              </fieldset>
            )}
            <div className={r.actions}>
              <button
                className="text-grid text-secondary hover:underline"
                onClick={() => reset(page)}
              >
                Refresh list
              </button>
              {(count > 1 || page > 1) && (
                <>
                  <button
                    className={button}
                    disabled={page <= 1}
                    onClick={() => reset(page - 1)}
                  >
                    Previous
                  </button>
                  {page} / {count}
                  <button
                    className={button}
                    disabled={page >= count}
                    onClick={() => reset(page + 1)}
                  >
                    Next
                  </button>
                </>
              )}
            </div>
            {screen?.type === "convert" && (
              <Actions
                edit={false}
                data={screen.data}
                id={screen.id}
                close={() => back()}
                done={(msg) => {
                  back(msg);
                  if (msg.startsWith("Purchase created"))
                    void listing(
                      user,
                      "purchases",
                      new URLSearchParams({ page: "1", limit: "10" }),
                      new AbortController().signal,
                    ).catch(() =>
                      say("Purchase created. Refresh Purchase history."),
                    );
                }}
              />
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
