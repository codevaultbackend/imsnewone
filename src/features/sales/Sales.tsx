"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ArrowDownToLine,
  ListFilter,
  Plus,
  Search,
  UserRound,
  UsersRound,
  PanelsTopLeft,
  ScrollText,
} from "lucide-react";
import { Data } from "../workspace/Data";
import { stores, storePath } from "../workspace/management";
import { companyUrl } from "../auth/routes";
import Shell from "@/components/workspace/Shell";
import type { MenuItem } from "@/components/workspace/Sidebar";
import Dialog from "@/components/workspace/Dialog";
import type { IMSUser } from "../auth/contracts";
import { employeeMenu, companyName } from "../workspace/userMenu";
import {
  type Doc,
  type Dashboard,
  type Person,
  type Ledger,
  type Scope,
  type Kind,
  fromAPI,
  names,
  scopeFor,
  pretty,
  dateLabel,
  money,
  qty,
} from "./model";
import {
  routes,
  loadDashboard,
  readDocuments,
  readLocal,
  save,
  empty,
} from "./api";
import { Wizard } from "./Wizard";
import { createCustomer, createDocument, type Request } from "./operations";
import { Customer, ActionForm, type Action } from "./Forms";
import { download } from "./pdf";
import "./sales.css";
import { Documents } from "./Documents";
import { protectedRequest } from "../auth/session";
import Register from "./Register";
import { blank } from "./model";

type Props = {
  user: IMSUser;
  admin?: {
    id: number;
    name: string;
    branch?: number;
    items: MenuItem[];
    switchCompany: () => void;
  };
};
const pages = {
  home: "Sales",
  SO: "Sales Order",
  PL: "Packing List",
  DC: "Delivery Challan",
  INV: "Invoice",
  RT: "Sales Returns",
  QT: "Quotations",
  client: "Sales order",
  all: "All S.O",
  create: "Sales Order",
  quote: "Quotation",
  order: "Order",
};
type Page = keyof typeof pages;
const tabs = ["Sales", "Quotations", "Pending"];
const docTabs = ["PL", "DC", "INV"] as const;
const filters = { status: "", from: "", to: "", client: "" };
const titles = [
  "Total Customers",
  "Pending Quotations",
  "Active Sales Order",
  "Sales Returns",
];
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Could not complete this request.";
export default function Sales(props: Props) {
  let scope: Scope;
  try {
    scope = scopeFor(props.user, props.admin);
  } catch (e) {
    return (
      <Shell
        user={props.user}
        title="Sales"
        company={props.admin?.name || companyName(props.user)}
        items={props.admin?.items || employeeMenu(props.user, "sales")}
      >
        <p role="alert">{message(e)}</p>
      </Shell>
    );
  }
  return <Workspace key={JSON.stringify(scope)} {...props} scope={scope} />;
}
function Workspace({ user, admin, scope }: Props & { scope: Scope }) {
  const key =
    "ims.sales." +
    user.id +
    "." +
    scope.company +
    "." +
    (scope.branch || "all");
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("screen") || "home";
  const page: Page =
    Object.hasOwn(pages, raw) && !(admin && ["create", "quote"].includes(raw))
      ? (raw as Page)
      : "home";
  const referenceId = params.get("ref") || "";
  const register =
    (page === "DC" || page === "PL" || (page === "SO" && !admin)) &&
    referenceId !== "workflow";
  const [ledger, setLedger] = useState<Ledger>(() =>
    routes.documents ? empty : readLocal(key),
  );
  const tab =
    ["home", "order"].includes(page) &&
    ["1", "2"].includes(params.get("tab") || "")
      ? Number(params.get("tab"))
      : 0;
  const [reload, retry] = useState(0),
    [query, search] = useState(""),
    [applied, apply] = useState(filters),
    [expanded, expand] = useState<string | null>(null),
    [offset, paginate] = useState(1);
  const [popup, open] = useState<
      "" | "customer" | "filter" | "date" | "return" | "menu"
    >(""),
    [action, act] = useState<{ d: Doc; a: Action }>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [selected, choose] = useState<Person>(),
    [notice, tell] = useState("");
  const [remote, setRemote] = useState<{
      id: string;
      data?: Dashboard;
      error?: string;
    }>(),
    [documentError, setDocumentError] = useState("");
  const lock = useRef(false);
  const [ready, setReady] = useState(!routes.documents);
  const { company, branch, admin: isAdmin } = scope;
  const term = page === "home" && tab !== 1 ? query.trim() : "";
  const serverPage =
    page === "home" &&
    tab === 0 &&
    !Object.values(applied).some(Boolean) &&
    !ledger.clients.length &&
    !ledger.records.length
      ? offset
      : undefined;
  const request = JSON.stringify([
    term,
    reload,
    company,
    branch,
    isAdmin,
    serverPage,
  ]);
  useEffect(() => {
    if (register || page === "order" || page === "quote" || page === "create")
      return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        loadDashboard(
          { company, branch, admin: isAdmin },
          term,
          controller.signal,
          serverPage,
        )
          .then((data) => {
            if (!controller.signal.aborted) setRemote({ id: request, data });
          })
          .catch((e) => {
            if (!controller.signal.aborted)
              setRemote({ id: request, error: message(e) });
          }),
      term ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, term, company, branch, isAdmin, serverPage, register, page]);
  useEffect(() => {
    if (!routes.documents) return;
    const controller = new AbortController();
    readDocuments({ company, branch, admin: isAdmin }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setReady(true);
          setLedger(data);
          setDocumentError("");
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setDocumentError(message(e));
      });
    return () => controller.abort();
  }, [company, branch, isAdmin, reload]);
  const data = remote?.id === request ? remote.data : undefined;
  const dashboardError = remote?.id === request ? remote.error : "";
  const loading = remote?.id !== request;
  const groups = data?.customers.map(fromAPI) || [];
  const clients = [
    ...new Map(
      [...groups.map((g) => g.customer), ...ledger.clients].map((c) => [
        c.id,
        c,
      ]),
    ).values(),
  ];
  const liveOrders = new Map(
    groups.flatMap((g) => g.orders).map((o) => [o.id, o]),
  );
  const records = [
    ...ledger.records.map((d) =>
      d.kind === "SO" && liveOrders.has(d.id)
        ? { ...d, ...liveOrders.get(d.id)!, lines: d.lines }
        : d,
    ),
    ...groups
      .flatMap((g) => g.orders)
      .filter(
        (d) => !ledger.records.some((v) => v.id === d.id && v.kind === "SO"),
      ),
  ];
  const client = clients.find((c) => c.id === referenceId);
  const order = records.find((d) => d.kind === "SO" && d.id === referenceId);
  const home = page === "home",
    wizard = page === "create" || page === "quote",
    byClient = page === "client" || page === "all";
  const kind =
    page === "order"
      ? docTabs[tab]
      : home
        ? tab === 1
          ? "QT"
          : "SO"
        : byClient
          ? "SO"
          : (page as Kind);
  const grouped = home && tab !== 1;
  function close() {
    open("");
    act(undefined);
    fail("");
  }
  function reset() {
    search("");
    apply(filters);
    paginate(1);
    expand(null);
    tell("");
    close();
  }
  function go(p: Page, id = "", i = 0) {
    const url = new URL(location.href);
    url.searchParams.delete("tab");
    if (i) url.searchParams.set("tab", String(i));
    url.searchParams.delete("ref");
    url.searchParams.delete("screen");
    if (p !== "home") url.searchParams.set("screen", p);
    if (id) url.searchParams.set("ref", id);
    window.history.pushState(null, "", url);
    reset();
    choose(undefined);
    window.scrollTo(0, 0);
  }
  function change(i: number) {
    go(page, referenceId, i);
  }
  function find(v: string) {
    search(v);
    paginate(1);
    expand(null);
  }
  const rootItems = admin?.items || employeeMenu(user, "sales");
  const items: MenuItem[] = rootItems.map((item) =>
    item.label === "Sales"
      ? {
          label: "Sales",
          active: true,
          icon: PanelsTopLeft,
          action: () => go("home"),
        }
      : item,
  );
  const links: MenuItem[] = (["SO", "PL", "DC", "INV"] as const).map((p) => ({
    label: pages[p],
    active:
      page === p ||
      (p === "SO" && (byClient || wizard || page === "QT")) ||
      (page === "order" && docTabs[tab] === p),
    icon: PanelsTopLeft,
    action: () => go(p),
  }));
  async function send(p: Person, body?: Request) {
    if (lock.current || admin) return;
    lock.current = true;
    wait(true);
    fail("");
    try {
      const d = body ? await createDocument(user, p, body) : undefined;
      const c = body ? p : await createCustomer(user, p);
      const next = {
        clients: [c, ...ledger.clients.filter((x) => x.id !== c.id)],
        records: d
          ? [
              d,
              ...ledger.records.filter(
                (x) => x.kind !== d.kind || x.id !== d.id,
              ),
            ]
          : ledger.records,
      };
      setLedger(next);
      if (!routes.documents) {
        try {
          sessionStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* API already committed */
        }
      }
      close();
      if (d) go(d.kind, d.kind === "SO" ? "" : "workflow");
      else if (wizard) choose(c);
      else reset();
      tell(
        d
          ? names[d.kind] + " created successfully · " + d.number
          : "Client created successfully · " + c.code,
      );
      retry((v) => v + 1);
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  async function commit(d?: Doc, c?: Person) {
    if (!ready || documentError)
      return fail("Documents are unavailable. Return to Sales and retry.");
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail("");
    try {
      const updates = d ? [d] : [];
      if (d?.kind === "SO" && d.parent) {
        const source = records.find(
          (v) => v.kind === "QT" && v.id === d.parent,
        );
        if (source)
          updates.push({ ...source, pending: false, status: "converted" });
      }
      const people = c ? [c] : d ? [d.customer] : [];
      const next = {
        clients: [
          ...people,
          ...ledger.clients.filter((v) => !people.some((p) => p.id === v.id)),
        ],
        records: [
          ...updates,
          ...ledger.records.filter(
            (v) => !updates.some((u) => u.id === v.id && u.kind === v.kind),
          ),
        ],
      };
      const value = await save(scope, key, next, {
        clients: people,
        records: updates,
      });
      setLedger(value);
      lock.current = false;
      close();
      if (c) {
        choose(c);
        if (!wizard) reset();
      }
      if (d) go(d.kind, "workflow");
      tell(
        (d?.number || c?.name) +
          (routes.save
            ? " saved."
            : " saved as a draft in this tab until sign-out."),
      );
    } catch (e) {
      fail(message(e));
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const show = (d: Doc, a: Action = "view") => {
    close();
    act({ d, a });
  };
  const childrenById = new Map(
    records.filter((v) => v.parent).map((v) => [v.parent + ":" + v.kind, v]),
  );
  const child = (d: Doc, k: Kind) => childrenById.get(d.id + ":" + k);
  const pending = (d: Doc) => d.pending;
  const status = (d: Doc) =>
    d.kind === "SO" && d.status === "pending"
      ? "Pending Action"
      : d.status === "E-way bill Pending"
        ? d.status
        : pretty(d.status);
  const match = (...parts: string[]) =>
    parts.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  const matchesPerson = (c: Person) => match(c.name, c.code, c.gst, c.store);
  const source = records.filter(
    (d) =>
      d.kind === kind &&
      (!byClient || d.customer.id === referenceId) &&
      (page !== "order" || d.orderId === referenceId),
  );
  const filtered = source.filter(
    (d) =>
      (!applied.status || status(d) === applied.status) &&
      (!applied.client || d.customer.id === applied.client) &&
      (!applied.from || d.date >= applied.from) &&
      (!applied.to || (!!d.date && d.date <= applied.to)) &&
      (matchesPerson(d.customer) ||
        match(d.number, d.so, d.po) ||
        (grouped && !d.draft && !!term)) &&
      (!grouped || tab !== 2 || pending(d)),
  );
  const byCustomer = new Map<string, Doc[]>();
  for (const d of filtered) {
    const group = byCustomer.get(d.customer.id) || [];
    group.push(d);
    byCustomer.set(d.customer.id, group);
  }
  const summaries = new Map(groups.map((g) => [g.customer.id, g.summary]));
  const visible = clients
    .map((c) => ({
      c,
      orders: byCustomer.get(c.id) || [],
      summary: summaries.get(c.id),
    }))
    .filter(
      (g) =>
        g.orders.length ||
        (tab === 0 &&
          !applied.from &&
          !applied.to &&
          !applied.status &&
          (!applied.client || applied.client === g.c.id) &&
          (matchesPerson(g.c) || !!g.summary)),
    );
  const length =
      serverPage && data
        ? data.pagination.total
        : grouped
          ? visible.length
          : filtered.length,
    limit = 5,
    last = Math.max(
      1,
      serverPage && data
        ? data.pagination.totalPages
        : Math.ceil(length / limit),
    ),
    current = Math.min(offset, last),
    start = (current - 1) * limit;
  const localStart = serverPage ? 0 : start;
  const s = data?.summary;
  const stats = [
    s?.total_customers,
    s?.pending_quotations,
    s?.active_sales_orders,
    s?.sales_returns,
  ];
  function pdf(d: Doc) {
    return (
      <button
        className="download"
        aria-label={"Download " + d.number}
        onClick={() => download(d).catch((e) => tell(message(e)))}
      >
        <ArrowDownToLine />
      </button>
    );
  }
  async function approveQuote(d: Doc) {
    if (
      lock.current ||
      admin ||
      !/^\d+$/.test(d.id) ||
      !window.confirm("Approve " + d.number + " and create its sales order?")
    )
      return;
    lock.current = true;
    wait(true);
    try {
      await protectedRequest("sales/approve/" + d.id, {
        method: "PUT",
        data: {},
      });
      const next = {
        ...ledger,
        records: ledger.records.filter((v) => v.kind !== "QT" || v.id !== d.id),
      };
      setLedger(next);
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {}
      go("SO");
      tell("Approval accepted. Verify the generated sales order.");
      retry((v) => v + 1);
    } catch (e) {
      tell(message(e));
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function mainAction(d: Doc) {
    const pl = child(d, "PL");
    if (admin) return <button onClick={() => show(d)}>View</button>;
    if (d.kind === "QT" && d.pending && !d.draft)
      return (
        <button disabled={busy} onClick={() => approveQuote(d)}>
          Approve quotation
        </button>
      );
    if (d.kind === "QT" && d.pending && d.draft)
      return <button onClick={() => show(d, "SO")}>Convert to SO</button>;
    if (d.kind === "SO" && pl)
      return <button onClick={() => go("order", d.id)}>View PL</button>;
    if (d.kind === "SO" && d.packable)
      return <button onClick={() => show(d, "PL")}>Create PL</button>;
    if (d.kind === "PL" && d.draft && d.status === "pending_approval")
      return <button onClick={() => show(d, "approve")}>Review</button>;
    if (d.kind === "PL" && d.status === "approved" && !child(d, "DC"))
      return <button onClick={() => show(d)}>View</button>;

    if (d.kind === "INV" && !d.eway)
      return <button onClick={() => show(d, "bill")}>Fill E-way bill</button>;
    return (
      <button onClick={() => show(d)}>
        {d.kind === "INV" ? "View Invoice" : "View"}
      </button>
    );
  }
  function details(rows: Doc[], nested = false) {
    return (
      <div className="gridbox">
        <table className="details">
          <thead>
            <tr>
              {["S no.", "SO Number", "Date", "Value", "Actions"].map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((d, i) => (
              <tr key={d.id}>
                <td>{(nested ? 0 : start) + i + 1}</td>
                <td>
                  <button className="plain" onClick={() => go("order", d.id)}>
                    {nested && <ScrollText />}
                    {d.number}
                  </button>
                  {d.draft && <small>Draft</small>}
                </td>
                <td data-title="Date">{dateLabel(d.date)}</td>
                <td data-title="Value">{money(d.value)}</td>
                <td>
                  <div className="actions">
                    <button onClick={() => show(d)}>View Details</button>
                    {pdf(d)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  function customerTable() {
    return (
      <div className="gridbox">
        <table className="customers">
          <thead>
            <tr>
              {[
                "",
                "Customer Name",
                "Total Sales Order",
                "Total Order Value",
                "Total Invoiced",
                "Pending Value",
                "Actions",
              ].map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          {visible
            .slice(localStart, localStart + limit)
            .map(({ c, orders, summary: g }) => {
              const active = (expanded ?? visible[localStart]?.c.id) === c.id;
              const needed = orders.filter(pending);
              const pl = needed.find((d) => d.packable);
              const sum = orders.reduce((v, d) => v + (d.value || 0), 0);
              const toggle = () => expand(active ? "" : c.id);
              return (
                <tbody key={c.id}>
                  <tr className="summary" data-open={active}>
                    <td>
                      <button
                        className="plain"
                        aria-label={"Expand " + c.name}
                        aria-expanded={active}
                        onClick={toggle}
                      >
                        {active ? <ChevronDown /> : <ChevronRight />}
                      </button>
                    </td>
                    <td>
                      <button
                        className="plain"
                        onClick={() => go("client", c.id)}
                      >
                        {c.name}
                      </button>
                      <small>
                        {[c.code, c.gst].filter(Boolean).join("  ·  ") ||
                          "Draft customer"}
                      </small>
                    </td>
                    <td data-title="Total Sales Order">
                      {g ? (g.total_sales_orders ?? "N/A") : orders.length}
                    </td>
                    <td data-title="Total Order Value">
                      {money(g ? g.total_order_value : sum)}
                    </td>
                    <td data-title="Total Invoiced">
                      {g
                        ? (g.total_invoiced ?? "N/A")
                        : records.filter(
                            (r) => r.kind === "INV" && r.customer.id === c.id,
                          ).length}
                    </td>
                    <td data-title="Pending Value">
                      {money(
                        g
                          ? g.pending_value
                          : orders
                              .filter(pending)
                              .reduce((v, d) => v + (d.value || 0), 0),
                      )}
                    </td>
                    <td>
                      {!admin && pl && needed.length === 1 && !active ? (
                        <button onClick={() => show(pl, "PL")}>
                          Make Pending PL
                        </button>
                      ) : (
                        <button
                          className={
                            needed.length || g?.action_required_count
                              ? "attention"
                              : ""
                          }
                          onClick={() => go("all", c.id)}
                        >
                          {needed.length || g?.action_required_count
                            ? "Action required"
                            : "All SO"}
                        </button>
                      )}
                    </td>
                  </tr>
                  {active && (
                    <tr>
                      <td className="nested" colSpan={7}>
                        {orders.length ? (
                          <>
                            {details(orders.slice(0, 2), true)}
                            <div className="actions justify-end mt-4">
                              <button onClick={() => go("all", c.id)}>
                                View all SO →
                              </button>
                            </div>
                          </>
                        ) : (
                          "No sales orders for this customer."
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              );
            })}
        </table>
      </div>
    );
  }
  function list() {
    const so = kind === "SO" || kind === "QT",
      specific = page === "order",
      units = kind === "PL" || specific || kind === "RT";
    const headers = [
      "S no.",
      ...(!specific
        ? [
            so
              ? kind === "QT"
                ? "Quotation Number"
                : "SO Number"
              : "SO Number",
            "Customer",
          ]
        : []),
      ...(!so ? [(kind === "INV" ? "Invoice" : kind) + " Number"] : []),
      so
        ? "Date"
        : specific && kind === "DC"
          ? "Dispatch Date"
          : "Creation Date",
      ...(so ? ["Value"] : units ? ["Quantity"] : []),
      "Status",
      "Actions",
    ];
    return (
      <div className="gridbox">
        <table className={"list " + kind}>
          <thead>
            <tr>
              {headers.map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(start, start + limit).map((d, i) => (
              <tr key={d.id}>
                <td>{start + i + 1}</td>
                {!specific && (
                  <>
                    <td data-title={headers[1]}>
                      <button
                        className="plain"
                        onClick={() => (so ? show(d) : go("order", d.orderId))}
                      >
                        {so ? d.number : d.so}
                      </button>
                    </td>
                    <td data-title="Customer">
                      <button
                        className="plain"
                        onClick={() => go("all", d.customer.id)}
                      >
                        {d.customer.name}
                      </button>
                    </td>
                  </>
                )}
                {!so && (
                  <td data-title={kind + " Number"}>
                    <button className="plain" onClick={() => show(d)}>
                      {d.number}
                    </button>
                  </td>
                )}
                <td data-title="Date">{dateLabel(d.date)}</td>
                {so ? (
                  <td data-title="Value">{money(d.value)}</td>
                ) : units ? (
                  <td data-title="Quantity">{qty(d)} Units</td>
                ) : null}
                <td data-title="Status">
                  <span
                    className="badge"
                    data-state={pending(d) ? "pending" : d.status}
                  >
                    {status(d)}
                  </span>
                  {d.draft && <small>Draft</small>}
                </td>
                <td>
                  <div className="actions">
                    {mainAction(d)}
                    {pdf(d)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const title = byClient
    ? pages[page] + ": " + (client?.name || "Client")
    : page === "order"
      ? order?.number ||
        records.find((r) => r.orderId === referenceId)?.so ||
        "Order"
      : page === "SO"
        ? "All SO"
        : pages[page];
  const titleBar = (
    <div className="row">
      <h1 className="heading">{title}</h1>
      {home && admin && (
        <Data path={storePath(admin.id)} schema={stores}>
          {({ stores: available }) => (
            <select
              aria-label="Sales scope"
              value={admin.branch || ""}
              onChange={(e) =>
                router.push(
                  companyUrl(admin.id, 3, Number(e.target.value) || undefined),
                )
              }
            >
              <option value="">All stores · {admin.name}</option>
              {available
                .filter((x) => x.company_id === admin.id)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.code}
                  </option>
                ))}
            </select>
          )}
        </Data>
      )}
      {home && !admin && (
        <div className="actions">
          <button onClick={() => open("customer")}>
            <UserRound />
            Create Customer
          </button>
          <button
            className="primary"
            onClick={() => go(tab === 1 ? "quote" : "create")}
          >
            <Plus />
            {tab === 1 ? "Create Quotation" : "Create Sale"}
          </button>
        </div>
      )}
      {page === "QT" && !admin && (
        <button className="primary" onClick={() => go("quote")}>
          <Plus />
          Create Quotation
        </button>
      )}
      {page === "RT" && !admin && (
        <button onClick={() => open("return")}>Create Return</button>
      )}
    </div>
  );
  const activeFilters = !!(applied.status || applied.client),
    dates = !!(applied.from || applied.to);
  const toolbar = (
    <div className="row toolbar">
      <label>
        <Search />
        <input
          aria-label="Search records"
          type="search"
          placeholder={
            kind === "SO"
              ? "Search by Store code or store name"
              : "Search by Sales order or client name"
          }
          value={query}
          onChange={(e) => find(e.target.value)}
        />
      </label>
      <div className="actions">
        <button aria-pressed={activeFilters} onClick={() => open("filter")}>
          <ListFilter />
          Filters
        </button>
        <button aria-pressed={dates} onClick={() => open("date")}>
          <CalendarDays />
          Date
        </button>
      </div>
    </div>
  );
  const returnable = records.filter((d) => d.kind === "INV" && !child(d, "RT"));
  const formProps = {
    busy,
    close: busy ? () => {} : close,
    submit: (d: Doc) => commit(d),
    error,
  };
  return (
    <Shell
      user={user}
      title={
        (user.store_name ||
          user.branch_name ||
          admin?.name ||
          companyName(user)) +
        " › " +
        pages[page]
      }
      company={admin?.name || companyName(user)}
      switchCompany={admin?.switchCompany}
      items={items}
      subMenu={{ parent: "Sales", links }}
      search={
        wizard || (page === "DC" && register)
          ? undefined
          : {
              query,
              onQuery: find,
              placeholder: "Search sales",
            }
      }
    >
      <section className="sales stack">
        <button className="section-menu" onClick={() => open("menu")}>
          Sales menu <ChevronDown />
        </button>
        {notice && (
          <div role="status" className="row notice">
            {notice}
            <button onClick={() => tell("")}>Dismiss</button>
          </div>
        )}
        {wizard ? (
          <Wizard
            key={page}
            busy={busy}
            submit={send}
            error={popup ? "" : error}
            close={() => go("home")}
            user={user}
            clearError={() => fail("")}
            selected={selected}
            set={choose}
            create={() => open("customer")}
          />
        ) : (
          <>
            {titleBar}
            {referenceId === "workflow" &&
              ["PL", "DC", "INV", "RT"].includes(page) &&
              !routes.save && (
                <p role="note">
                  Draft workspace only. Changes here do not update server
                  approvals, inventory or dispatch.
                </p>
              )}
            {home && (
              <>
                <div className="switch">
                  {tabs.slice(0, 2).map((t, i) => (
                    <button
                      key={t}
                      aria-pressed={i === tab}
                      onClick={() => change(i)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="metrics">
                  {titles.map((t, i) => (
                    <div className="box" key={t}>
                      <button
                        className="plain"
                        onClick={() =>
                          i === 0
                            ? change(0)
                            : go((["home", "QT", "SO", "RT"] as const)[i])
                        }
                      >
                        <span>
                          <UsersRound />
                        </span>
                        {t}
                        <strong>{stats[i] ?? (loading ? "…" : "N/A")}</strong>
                      </button>
                      {i === 3 && !admin && (
                        <button onClick={() => open("return")}>
                          Create Return
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            {(home || page === "order") && (
              <div className="tabs">
                {(home ? tabs : docTabs.map((k) => names[k])).map((t, i) => (
                  <button
                    key={t}
                    aria-pressed={tab === i}
                    onClick={() => change(i)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            )}
            {(page === "DC" || page === "PL" || (page === "SO" && !admin)) && (
              <div className="actions">
                <button
                  aria-pressed={register}
                  className={register ? "primary" : ""}
                  onClick={() => go(page)}
                >
                  Server records
                </button>
                <button
                  aria-pressed={!register}
                  className={!register ? "primary" : ""}
                  onClick={() => go(page, "workflow")}
                >
                  Workflow &amp; drafts
                </button>
              </div>
            )}
            {page === "INV" && (
              <div className="actions">
                <label>
                  Issued invoices by sales order{" "}
                  <select
                    aria-label="Choose invoice order"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) go("order", e.target.value, 2);
                    }}
                  >
                    <option value="">Select order</option>
                    {records
                      .filter((d) => d.kind === "SO" && !d.draft)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.number} · {d.customer.name}
                        </option>
                      ))}
                  </select>
                </label>
                <small>Workspace drafts appear below.</small>
              </div>
            )}
            {page === "order" || (register && page === "DC") ? (
              <Documents
                key={kind + referenceId}
                kind={kind as "PL" | "DC" | "INV"}
                so={page === "order" ? referenceId : undefined}
                scope={scope}
                query={query}
                search={find}
                visit={(id) => go("order", id, page === "DC" ? 1 : tab)}
              />
            ) : register && (page === "PL" || page === "SO") ? (
              <Register
                key={page + referenceId}
                kind={page}
                scope={scope}
                query={query}
                search={find}
                orderId={/^\d+$/.test(referenceId) ? referenceId : undefined}
                visit={(id) => go("order", id)}
                viewLists={(id) => go("PL", id)}
                draft={(r) => {
                  if (!("total_amount" in r)) return;
                  const id = String(r.id);
                  show(
                    {
                      id,
                      kind: "SO",
                      number: r.so_number,
                      so: r.so_number,
                      orderId: id,
                      parent: "",
                      date: r.created_at.slice(0, 10),
                      customer: {
                        ...blank,
                        id: String(r.client_id),
                        name: r.customer_name,
                      },
                      lines: [],
                      value: r.total_amount,
                      status: r.status,
                      note: r.remarks || "",
                      po: r.customer_po_number || "",
                      eway: "",
                      pending: true,
                      packable: true,
                      draft: false,
                    },
                    "PL",
                  );
                }}
              />
            ) : (
              <>
                {toolbar}
                {(dashboardError || documentError) && (
                  <div role="alert" className="row">
                    {documentError || dashboardError}
                    <button onClick={() => retry(reload + 1)}>Retry</button>
                  </div>
                )}
                {loading && kind === "SO" && (
                  <p role="status">Loading sales…</p>
                )}
                {length
                  ? grouped
                    ? customerTable()
                    : byClient
                      ? details(filtered.slice(start, start + limit))
                      : list()
                  : !loading &&
                    !dashboardError &&
                    !documentError && (
                      <div className="box empty">
                        {query || activeFilters || dates ? (
                          <>
                            <p>No matching records.</p>
                            <button onClick={reset}>Clear filters</button>
                          </>
                        ) : (
                          <>
                            <p>
                              {kind === "SO"
                                ? "No sales orders to display."
                                : "No " +
                                  names[kind].toLowerCase() +
                                  " records to display."}
                            </p>
                            {!routes.documents && kind !== "SO" && (
                              <p>
                                {kind === "QT"
                                  ? "Only quotations created in this tab are listed."
                                  : "Only drafts from this tab are available."}
                              </p>
                            )}
                            {(!admin || !["QT", "SO"].includes(kind)) && (
                              <button
                                onClick={() =>
                                  go(
                                    kind === "QT"
                                      ? "quote"
                                      : kind === "SO"
                                        ? "create"
                                        : "SO",
                                  )
                                }
                              >
                                {kind === "QT"
                                  ? "Create Quotation"
                                  : kind === "SO"
                                    ? "Create Sale"
                                    : "All SO"}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                <footer>
                  <span>
                    Showing {length ? start + 1 : 0}–
                    {Math.min(start + limit, length)} of {length} records
                  </span>
                  <div className="actions">
                    <button
                      aria-label="Previous page"
                      disabled={current === 1}
                      onClick={() => {
                        expand(null);
                        paginate(current - 1);
                      }}
                    >
                      <ChevronLeft />
                    </button>
                    {Array.from(
                      { length: Math.min(3, last) },
                      (_, i) =>
                        Math.max(1, Math.min(last - 2, current - 1)) + i,
                    ).map((n) => (
                      <button
                        key={n}
                        className={n === current ? "primary" : ""}
                        aria-current={n === current ? "page" : undefined}
                        onClick={() => {
                          expand(null);
                          paginate(n);
                        }}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      aria-label="Next page"
                      disabled={current === last}
                      onClick={() => {
                        expand(null);
                        paginate(current + 1);
                      }}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </footer>
              </>
            )}
          </>
        )}
      </section>
      {popup === "customer" && (
        <Customer
          close={formProps.close}
          busy={busy}
          error={error}
          submit={(p) => send(p)}
        />
      )}
      {action && (
        <ActionForm
          {...formProps}
          d={action.d}
          action={action.a}
          next={
            admin
              ? undefined
              : action.d.kind === "PL" &&
                  action.d.draft &&
                  action.d.status === "approved" &&
                  !child(action.d, "DC")
                ? () => show(action.d, "DC")
                : action.d.kind === "DC" && !child(action.d, "INV")
                  ? () => show(action.d, "INV")
                  : undefined
          }
        />
      )}
      {popup === "menu" && (
        <Dialog title="Sales" close={close}>
          <div className="sales stack">
            {(["home", "SO", "PL", "DC", "INV", "QT", "RT"] as const).map(
              (p) => (
                <button key={p} onClick={() => go(p)}>
                  {pages[p]}
                </button>
              ),
            )}
          </div>
        </Dialog>
      )}
      {popup === "return" && (
        <Dialog title="Create Return" close={close}>
          <div className="sales stack">
            {returnable.length ? (
              returnable.map((d) => (
                <button key={d.id} onClick={() => show(d, "RT")}>
                  {d.number} · {d.customer.name}
                </button>
              ))
            ) : (
              <>
                <p>
                  No eligible invoices. Create an invoice before recording a
                  return.
                </p>
                <button onClick={() => go("INV")}>View invoices</button>
              </>
            )}
          </div>
        </Dialog>
      )}
      {(popup === "filter" || popup === "date") && (
        <Dialog title={popup === "filter" ? "Filters" : "Date"} close={close}>
          <form
            className="sales stack"
            onSubmit={(e) => {
              e.preventDefault();
              const values = {
                ...applied,
                ...Object.fromEntries(new FormData(e.currentTarget)),
              } as typeof filters;
              if (values.from && values.to && values.from > values.to)
                return fail("End date must follow the start date.");
              apply(values);
              paginate(1);
              expand(null);
              close();
            }}
          >
            {popup === "date" ? (
              <>
                <label>
                  From
                  <input type="date" name="from" defaultValue={applied.from} />
                </label>
                <label>
                  To
                  <input type="date" name="to" defaultValue={applied.to} />
                </label>
              </>
            ) : (
              <>
                <label>
                  Status
                  <select name="status" defaultValue={applied.status}>
                    <option value="">All statuses</option>
                    {[...new Set(source.map(status))].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Customer
                  <select name="client" defaultValue={applied.client}>
                    <option value="">All customers</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="row">
              <button
                type="button"
                onClick={() => {
                  apply(filters);
                  paginate(1);
                  close();
                }}
              >
                Reset
              </button>
              <button className="primary">Apply</button>
            </div>
          </form>
        </Dialog>
      )}
    </Shell>
  );
}
