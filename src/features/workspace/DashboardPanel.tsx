"use client";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { useState, useMemo, useEffect, type ReactNode } from "react";
import {
  Store as Shop,
  Warehouse,
  MapPin,
  Users,
  Package,
  ShoppingCart,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Activity,
  CheckCircle,
} from "lucide-react";
import Dialog from "@/components/workspace/Dialog";
import { protectedRequest, useSessionUser } from "@/features/auth/session";
import {
  storePath,
  staffPath,
  employees,
  values,
  save,
  type Company,
  type Store,
  type Employee,
} from "./management";
import { Data, SaveForm, Fields } from "./Data";
import Employees from "./Employees";
import {
  analyticsPath,
  parseSummary,
  storeStats,
  teamStats,
  type Period,
  type Summary,
} from "./analytics";
import { ui as s } from "@/components/workspace/ui";
import { graphUI as d } from "@/components/workspace/ui";
const Graphs = dynamic(() => import("./Graphs"), {
  ssr: false,
  loading: () => (
    <div className={s.box} role="status">
      Loading charts…
    </div>
  ),
});
const number = new Intl.NumberFormat("en-IN");
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export type DashboardProps = {
  company: Company;
  view: number;
  query: string;
  navigate: (view: number, bid?: number) => void;
};
type Result = { path: string; data?: Summary; failed?: boolean };
function useReport(cid: number, bid: number | null, period: Period) {
  const path = analyticsPath(cid, bid, period);
  const [result, set] = useState<Result>();
  const [version, retry] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const { signal } = controller;
    protectedRequest(path, { signal })
      .then((raw) => parseSummary(raw, cid, bid, period))
      .then((data) => {
        if (!signal.aborted) set({ path, data });
      })
      .catch(() => {
        if (!signal.aborted) set({ path, failed: true });
      });
    return () => controller.abort();
  }, [path, cid, bid, period, version]);
  const current = result?.path === path ? result : undefined;
  return {
    loading: Boolean(path && !current),
    data: current?.data,
    notice: !path ? null : !current ? (
      <p role="status">Loading inventory analytics…</p>
    ) : current.failed ? (
      <div className={d.message} role="alert">
        Inventory analytics unavailable.
        <button
          onClick={() => {
            set(undefined);
            retry((v) => v + 1);
          }}
        >
          Retry
        </button>
      </div>
    ) : null,
  };
}
const icons = [Shop, Package, ShoppingCart, ClipboardList];
const basic = [Shop, CheckCircle, Warehouse, MapPin];
function Cards({ list, report }: { list: Store[]; report?: Summary }) {
  const labels = report
    ? ["Total Stores", "Inventory Value", "Pending POs", "Pending SOs"]
    : ["Total Stores", "Active Stores", "Warehouses", "States"];
  const amounts = report
    ? [
        number.format(list.length),
        money.format(report.inventoryValue),
        number.format(report.purchase.pending),
        number.format(report.sales.pending),
      ]
    : [
        list.length,
        list.filter((x) => x.status === "ACTIVE").length,
        list.filter((x) => x.type === "WAREHOUSE").length,
        new Set(list.map((x) => x.state?.trim().toLowerCase()).filter(Boolean))
          .size,
      ].map((x) => number.format(x));
  return (
    <div className={d.cards}>
      {labels.map((label, i) => {
        const Icon = (report ? icons : basic)[i];
        return (
          <article className={s.metric + " ims-metric"} key={label}>
            <Icon aria-hidden />
            <span>{label}</span>
            <strong>{amounts[i]}</strong>
          </article>
        );
      })}
    </div>
  );
}
function Inventory({ data, filter }: { data: Summary; filter: ReactNode }) {
  return (
    <Graphs
      title="Inventory management"
      status="Stock Status"
      keys={["Stock In", "Stock Out"]}
      plot={data.movement}
      filter={filter}
      slices={[
        { label: "In Stock", value: data.stock.available },
        { label: "Low Stock", value: data.stock.low },
        { label: "Out of Stock", value: data.stock.out },
      ]}
    />
  );
}
function Orders({ data }: { data: Summary }) {
  return (
    <div className={d.overview}>
      <article className={s.metric + " ims-metric"}>
        <Package aria-hidden />
        <span>Inventory value</span>
        <strong>{money.format(data.inventoryValue)}</strong>
      </article>
      {(["purchase", "sales"] as const).map((k) => (
        <section className={s.box} key={k}>
          <h2>{k === "purchase" ? "Purchase" : "Sales"} Overview</h2>
          <dl className={d.stats}>
            {(["pending", "completed", "returns"] as const).map((field, i) => (
              <div key={field}>
                <dt>
                  {
                    (k === "purchase"
                      ? ["Pending POs", "Received orders", "Purchase returns"]
                      : ["Pending SOs", "Completed orders", "Sales returns"])[i]
                  }
                </dt>
                <dd>
                  <strong>{number.format(data[k][field])}</strong>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
function Team({ store, rows }: { store: Store; rows: Employee[] }) {
  const scoped = rows.filter((x) => x.branch_id === store.id);
  const stats = teamStats(scoped);
  return (
    <>
      <div className={d.cards}>
        {[
          "Employees",
          "Active employees",
          "Inactive employees",
          "Store status",
        ].map((label, i) => (
          <article className={s.metric + " ims-metric"} key={label}>
            <Users aria-hidden />
            <span>{label}</span>
            <strong>
              {
                [
                  scoped.length,
                  stats.slices[0].value,
                  stats.slices[1].value,
                  store.status,
                ][i]
              }
            </strong>
          </article>
        ))}
      </div>
      <Graphs
        {...stats}
        title="Active employee access"
        status="Employee status"
        keys={["Enabled", "Disabled"]}
        filter={null}
      />
    </>
  );
}
function Directory({
  rows,
  report,
  add,
  visit,
  reload,
}: {
  rows: Store[];
  report?: Summary;
  add?: () => void;
  visit: (row: Store) => void;
  reload: () => void;
}) {
  const [page, go] = useState(0);
  const [status, filter] = useState("");
  const [order, sort] = useState("Name");
  const filtered = useMemo(
    () =>
      rows
        .filter((x) => !status || x.status === status)
        .sort((a, b) =>
          order === "Name"
            ? a.name.localeCompare(b.name, undefined, { numeric: true })
            : a.code.localeCompare(b.code),
        ),
    [rows, status, order],
  );
  const end = Math.max(0, Math.ceil(filtered.length / 8) - 1),
    index = Math.min(page, end);
  const metrics = useMemo(
    () => new Map(report?.stores.map((x) => [x.id, x])),
    [report],
  );
  const labels = report
    ? ["Store Name", "Stock Qty", "Purchase", "Sale", "Stock In", "Stock Out"]
    : ["Store Name", "Code", "Location", "State", "Type", "Status"];
  return (
    <section className={s.tableBox + " " + d.directory}>
      <div className={s.row}>
        <h2>Store overview</h2>
        {add ? (
          <button className={s.primary} onClick={add}>
            Add Store
          </button>
        ) : (
          <small>Company inactive</small>
        )}
      </div>
      <div className={d.controls}>
        <select
          aria-label="Store status"
          value={status}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        >
          <option value="">All statuses</option>
          {[...new Set(rows.map((x) => x.status))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Sort stores"
          value={order}
          onChange={(e) => {
            sort(e.target.value);
            go(0);
          }}
        >
          <option value="Name">By name</option>
          <option value="Code">By code</option>
        </select>
        <button aria-label="Refresh stores" onClick={reload}>
          <RefreshCw />
        </button>
      </div>
      {filtered.length ? (
        <div
          className={s.scroll}
          role="region"
          aria-label="Stores"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {[...labels, "Action"].map((x) => (
                  <th scope="col" key={x}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.slice(index * 8, index * 8 + 8).map((row) => {
                const m = metrics.get(row.id);
                const fields = report
                  ? [
                      row.name,
                      m?.quantity,
                      m?.purchase,
                      m?.sale,
                      m?.incoming,
                      m?.outgoing,
                    ]
                  : [
                      row.name,
                      row.code,
                      row.location,
                      row.state,
                      row.type?.replaceAll("_", " "),
                      row.status,
                    ];
                return (
                  <tr key={row.id}>
                    {fields.map((x, i) => (
                      <td key={labels[i]} data-label={labels[i]}>
                        {typeof x === "number" ? number.format(x) : x || "—"}
                      </td>
                    ))}
                    <td>
                      <button
                        onClick={() => visit(row)}
                        aria-label={"View " + row.name}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-5">No stores to display.</p>
      )}
      {end > 0 && (
        <div className={d.pager}>
          <button
            aria-label="Previous page"
            disabled={!index}
            onClick={() => go(index - 1)}
          >
            <ChevronLeft />
          </button>
          {index + 1} / {end + 1}
          <button
            aria-label="Next page"
            disabled={index === end}
            onClick={() => go(index + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}
export default function DashboardPanel({
  company,
  view,
  query,
  navigate,
  list,
  reload,
}: DashboardProps & { list: Store[]; reload: () => void }) {
  const user = useSessionUser();
  const [adding, open] = useState(false);
  const requested = useSearchParams().get("store");
  const selected =
    requested && /^[1-9]\d{0,9}$/.test(requested)
      ? Number(requested)
      : undefined;
  const [period, change] = useState<Period>("weekly");
  const [group, groupBy] = useState<"type" | "state">("type");
  const rows = useMemo(
    () =>
      list.filter((x) =>
        [x.name, x.code, x.location, x.state, x.type]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      ),
    [list, query],
  );
  const options = view === 1 ? rows : list;
  const store = options.find((x) => x.id === selected) ?? options[0];

  const active = company.status === "ACTIVE";
  const visit = (row: Store) => {
    navigate(1, row.id);
  };
  const picker = store ? (
    <select
      aria-label="Select store"
      value={store.id}
      onChange={(e) => navigate(view, Number(e.target.value))}
    >
      {options.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name} · {x.code}
        </option>
      ))}
    </select>
  ) : null;
  const periodPicker = (
    <select
      aria-label="Inventory period"
      value={period}
      onChange={(e) => change(e.target.value as Period)}
    >
      <option value="daily">Daily</option>
      <option value="weekly">Weekly</option>
      <option value="monthly">Monthly</option>
    </select>
  );
  const stats = useMemo(() => storeStats(list, group), [list, group]);
  const path = storePath(company.id);
  if (view !== 0 && requested !== null && !list.some((x) => x.id === selected))
    return (
      <section role="alert" className={s.box}>
        <h2>Store unavailable</h2>
        <p className="my-4">
          This store is unavailable for the selected company.
        </p>
        <button className={s.outline} onClick={() => navigate(0)}>
          Back to dashboard
        </button>
      </section>
    );
  if (view === 2)
    return (
      <>
        <div className={d.head}>
          <h1>Employee Management</h1>
          {picker}
        </div>
        {store ? (
          <Employees
            key={store.id}
            store={store}
            active={active && store.status === "ACTIVE"}
            query={query}
          />
        ) : (
          <button className={s.outline} onClick={() => navigate(0)}>
            Go to stores
          </button>
        )}
      </>
    );
  if (view === 1)
    return store ? (
      <>
        <div className={d.head}>
          <h1>Hi, {user?.name.split(" ")[0]}</h1>
          {picker}
        </div>
        <Report period={period} cid={company.id} bid={store.id}>
          {(report) =>
            report ? (
              <>
                <Orders data={report} />
                <Inventory data={report} filter={periodPicker} />
              </>
            ) : (
              <Data path={staffPath(store.id)} schema={employees}>
                {(data) => <Team store={store} rows={data.employees} />}
              </Data>
            )
          }
        </Report>
        <section className={s.box}>
          <div className={d.head}>
            <h2>
              {store.name} · {store.code}
            </h2>
            <button
              className={s.primary}
              onClick={() => {
                navigate(2, store.id);
              }}
            >
              Manage employees
            </button>
          </div>
          <p>
            {[store.type, store.location, store.state, store.status]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p>
            {[store.address, store.city, store.email, store.contact_number]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <button className="text-primary" onClick={() => navigate(0)}>
            Back to dashboard
          </button>
        </section>
      </>
    ) : (
      <div className={d.message}>
        No matching stores.
        <button onClick={() => navigate(0)}>Back to dashboard</button>
      </div>
    );
  return (
    <Report period={period} cid={company.id} bid={null}>
      {(report) => (
        <>
          <Cards list={list} report={report} />
          {report ? (
            <Inventory data={report} filter={periodPicker} />
          ) : (
            <Graphs
              {...stats}
              keys={["Active", "Non-active"]}
              title="Store distribution"
              status="Store status"
              filter={
                <select
                  aria-label="Group stores"
                  value={group}
                  onChange={(e) => groupBy(e.target.value as typeof group)}
                >
                  <option value="type">By type</option>
                  <option value="state">By state</option>
                </select>
              }
            />
          )}
          <div className={d.bottom}>
            <Directory
              key={query}
              rows={rows}
              report={report}
              visit={visit}
              reload={reload}
              add={active ? () => open(true) : undefined}
            />
            <section className={s.box + " " + d.list}>
              {report ? (
                <>
                  <h2>Recent Activities</h2>
                  <small>Latest system updates</small>
                  {report.activities.slice(0, 5).map((a, i) => (
                    <div key={i} className={s.activity}>
                      <Activity />
                      <div>
                        {a.title}
                        <small>{a.detail}</small>
                        <small>{new Date(a.at).toLocaleString("en-IN")}</small>
                      </div>
                    </div>
                  ))}
                  {!report.activities.length && <p>No recent activities.</p>}
                </>
              ) : (
                <>
                  <h2>Store directory</h2>
                  <small>Open a store to see its team</small>
                  {rows.slice(0, 5).map((x) => (
                    <button
                      key={x.id}
                      className={s.activity + " " + d.entry}
                      onClick={() => visit(x)}
                    >
                      <Shop />
                      <span>
                        {x.name}
                        <small>
                          {[x.location, x.state].filter(Boolean).join(", ") ||
                            x.code}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                  {!rows.length && <p>No matching stores.</p>}
                </>
              )}
            </section>
          </div>
          {adding && (
            <Dialog title="Add Store" close={() => open(false)}>
              <SaveForm
                label="Create store"
                submit={async (form) => {
                  const data = values(form);
                  if (!data.name || !data.code || !data.state || !data.location)
                    throw Error("Complete all required fields.");
                  await save(path, "POST", {
                    ...data,
                    code: data.code.toUpperCase(),
                  });
                  open(false);
                  navigate(view);
                  reload();
                }}
              >
                <Fields
                  names={["name", "code", "location", "state"]}
                  required={["name", "code", "location", "state"]}
                />
                <label>
                  Type
                  <select name="type">
                    {["WAREHOUSE", "RETAIL", "HEAD_OFFICE", "FRANCHISE"].map(
                      (t) => (
                        <option key={t}>{t}</option>
                      ),
                    )}
                  </select>
                </label>
                <Fields
                  names={[
                    "address",
                    "city",
                    "pincode",
                    "gst_number",
                    "contact_number",
                    "email",
                  ]}
                />
              </SaveForm>
            </Dialog>
          )}
        </>
      )}
    </Report>
  );
}
function Report({
  cid,
  bid,
  period,
  children,
}: {
  cid: number;
  bid: number | null;
  period: Period;
  children: (data?: Summary) => ReactNode;
}) {
  const { data, notice, loading } = useReport(cid, bid, period);
  if (loading) return notice;
  return (
    <>
      {notice}
      {children(data)}
    </>
  );
}
