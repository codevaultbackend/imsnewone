import { Fragment, useState } from "react";
import { storeNavigation } from "@/components/workspace/AdminSidebar";
import { ChevronDown, ChevronRight, Download, Pencil } from "lucide-react";
import {
  Cards,
  GridTable,
  Tools,
  Modal,
  Tag,
  type Save,
} from "@/components/workspace/AdminKit";
import {
  money,
  total,
  orderValue,
  purchases,
  purchaseValue,
  salesValue,
  stockState,
  approve,
  csv,
  dateLabel,
  type Order,
  type Store,
} from "./demoData";

const qty = (o: Order) => o.items.reduce((a, i) => a + i.qty, 0);
const received = (o: Order) => ["Approved", "Converted"].includes(o.status);
const invDate = (o: Order) => o.invoiceDate || o.date;
const itemHead = [
  "Category",
  "Item",
  "Product Code",
  "HSN Code",
  "Qty",
  "Unit",
];
const lines = (o: Order) =>
  o.items.map((i) => [i.category, i.name, i.code, i.hsn, i.qty, i.unit]);
function items(o: Order, priced = true) {
  return (
    <GridTable
      headers={priced ? [...itemHead, "Value"] : itemHead}
      rows={lines(o).map((r, j) =>
        priced ? [...r, money(o.items[j].qty * o.items[j].rate)] : r,
      )}
    />
  );
}
function invoice(o: Order) {
  csv(o.invoice, [
    [o.supplier, o.invoice, invDate(o), o.grn, o.rfq],
    [...itemHead, "Rate", "Value"],
    ...lines(o).map((r, j) => [
      ...r,
      o.items[j].rate,
      o.items[j].qty * o.items[j].rate,
    ]),
    ["Taxable", total(o.items)],
    ["GST", orderValue(o) - total(o.items)],
    ["Total", orderValue(o)],
  ]);
}
export function Charts({ stores }: { stores: Store[] }) {
  const [period, set] = useState("Weekly");
  const stock = stores.flatMap((s) => s.stock);
  const [a, b, c] = ["In Stock", "Low Stock", "Out of Stock"].map(
    (x) => stock.filter((i) => stockState(i) === x).length,
  );
  const percent = (n: number) => (100 * n) / (stock.length || 1);
  const data = (
    period === "Weekly"
      ? ["Week 1", "Week 2", "Week 3", "Week 4"]
      : period === "Daily"
        ? ["23", "24", "25", "26", "27", "28", "29"]
        : ["Sep", "Oct", "Nov", "Dec"]
  ).map((label) => ({ label, in: 0, out: 0 }));
  function bucket(date: string) {
    const day = +date.slice(-2);
    return data[
      period === "Weekly"
        ? Math.min(3, Math.floor((day - 1) / 7))
        : period === "Daily"
          ? day - 23
          : +date.slice(5, 7) - 9
    ];
  }
  for (const s of stores) {
    for (const o of s.orders) {
      const d = bucket(o.date);
      if (d && received(o)) d.in += qty(o);
    }
    for (const x of s.sales) {
      const d = bucket(x.date);
      if (d && x.status === "Completed") d.out += x.qty;
    }
  }
  const max = Math.max(
    4,
    Math.ceil(Math.max(...data.flatMap((d) => [d.in, d.out])) / 4) * 4,
  );
  return (
    <div className="charts">
      <section className="box">
        <div className="between">
          <h2>Inventory management</h2>
          <select
            aria-label="Chart frequency"
            value={period}
            onChange={(e) => set(e.target.value)}
          >
            {["Daily", "Weekly", "Monthly"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div className="between legend">
          <small>{period === "Monthly" ? "2026" : "Dec 2026"}</small>
          <span>
            <em />
            Stock In <em />
            Stock Out
          </span>
        </div>
        <div className="chart">
          <div className="scale">
            {[4, 3, 2, 1, 0].map((x) => (
              <span key={x}>{(max * x) / 4}</span>
            ))}
          </div>
          {data.map((d) => (
            <div
              key={d.label}
              title={d.label + " · In " + d.in + " / Out " + d.out}
            >
              <b style={{ height: (d.in / max) * 100 + "%" }} />
              <b style={{ height: (d.out / max) * 100 + "%" }} />
              <small>{d.label}</small>
            </div>
          ))}
        </div>
      </section>
      <section className="box">
        <h2>Stock Status</h2>
        <div className="donuts">
          <div
            className="donut"
            style={{
              background: stock.length
                ? "conic-gradient(from -55deg, var(--accent) " +
                  percent(a) +
                  "%,#ff9128 0 " +
                  percent(a + b) +
                  "%,#ff4046 0)"
                : "var(--line)",
            }}
          />
          <div>
            {[a, b, c].map((n, i) => (
              <div className="keyLine" key={i}>
                <em
                  style={{
                    background: ["var(--accent)", "#ff9128", "#ff4046"][i],
                  }}
                />
                {["In Stock", "Low Stock", "Out of Stock"][i]}
                <span>{n}</span>
                <small>{percent(n).toFixed(1)}%</small>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
const tabs = storeNavigation.map(([, label]) => label);
type Props = {
  store: Store;
  tab: string;
  save: Save;
  move: (path: string) => void;
};
export function StoreDetail({ store: s, tab, save, move }: Props) {
  const base = s.company + "/store/" + s.id + "/";
  const [doc, select] = useState<Order>(),
    [action, set] = useState(""),
    [sale, pick] = useState<Store["sales"][number]>();
  const rfq = tab === "rfq",
    orders = s.orders.filter((o) => rfq || !o.status.startsWith("RFQ"));
  const pending = (o: Order) =>
    o.status === (rfq ? "RFQ pending" : "GRN pending");
  const state = (o: Order) =>
    rfq
      ? o.status.startsWith("RFQ")
        ? o.status.slice(4)
        : "approved"
      : o.status.replace("GRN ", "");
  const label = rfq ? "RFQ" : "GRN";
  function view(o: Order, mode = "") {
    select(o);
    set(mode);
  }
  function commit(op: string, value = "") {
    if (!doc) return;
    save(
      (d) => {
        const store = d.stores.find((x) => x.id === s.id)!;
        const o = store.orders.find((x) => x.id === doc.id)!;
        if (op === "convert" && o.status === "Approved") {
          o.status = "Converted";
          o.invoiceDate = value;
        } else if (pending(o)) {
          if (op === "reject") {
            o.status = label + " rejected";
            o.reason = value;
          } else if (rfq) o.status = "RFQ approved";
          else approve(store, o);
        }
      },
      op === "convert"
        ? "Purchase recorded"
        : label + (op === "reject" ? " rejected" : " approved"),
    );
    select(undefined);
  }
  const stock = s.stock,
    completed = s.sales.filter((x) => x.status === "Completed");
  const salesHead = ["Order", "Date", "Customer", "Qty", "Value", "Status"];
  const inventoryHead = [
    "Item Name",
    "Category",
    "Quantity",
    "HSN",
    "Price/Piece",
    "Costing",
    "Aging",
  ];
  const summary = [
    ["Inventory", stock.length, total(stock)],
    ["Purchase", purchases(s).length, purchaseValue(s)],
    ["Completed sales", completed.length, salesValue(s)],
  ];
  return (
    <>
      <div className="between">
        <div>
          <h1 className="storeName">{s.name}</h1>
          <div className="row meta">
            Store Code: {s.code}
            <span>
              Location: {s.city}, {s.state}
            </span>
            <Tag label={s.active ? "Active" : "Inactive"} />
          </div>
        </div>
        <button
          className="btn2"
          onClick={() => move(s.company + "/edit-store/" + s.id)}
        >
          <Pencil />
          Edit Store
        </button>
      </div>
      <nav
        aria-label="Store sections"
        className="tabs"
        ref={(el) => {
          const active = el?.querySelector<HTMLElement>(".primary");
          if (el && active)
            el.scrollLeft =
              active.offsetLeft -
              el.offsetLeft -
              el.clientWidth / 2 +
              active.clientWidth / 2;
        }}
      >
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t.toLowerCase() ? "primary" : ""}
            aria-current={tab === t.toLowerCase() ? "page" : undefined}
            onClick={() => move(base + t.toLowerCase())}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "overview" ? (
        <>
          <div className="overviewCards">
            <Cards data={[["Inventory Value", money(total(stock))]]} />
            {["Purchase", "Sales"].map((t, j) => (
              <button
                className="box"
                key={t}
                onClick={() => move(base + t.toLowerCase())}
              >
                <h2 className="between">
                  {t} Overview
                  <ChevronRight />
                </h2>
                <div className="between">
                  {(j
                    ? [
                        ["Pending SOs", s.sales.length - completed.length],
                        ["Completed orders", completed.length],
                        ["Total Sales", money(salesValue(s))],
                      ]
                    : [
                        ["Pending RFQs", ordersCount("RFQ pending")],
                        ["Received orders", s.orders.filter(received).length],
                        ["Pending GRNs", ordersCount("GRN pending")],
                      ]
                  ).map(([title, num]) => (
                    <div key={title}>
                      <small>{title}</small>
                      <strong>{num}</strong>
                    </div>
                  ))}
                </div>
              </button>
            ))}
          </div>
          <Charts stores={[s]} />
        </>
      ) : tab === "inventory" ? (
        <>
          <Cards
            data={[
              ["Total Categories", new Set(stock.map((i) => i.category)).size],
              ["Total Stocks", money(total(stock))],
              [
                "Low Stock",
                stock.filter((i) => stockState(i) === "Low Stock").length,
              ],
              ["Out of Stock", stock.filter((i) => !i.qty).length],
            ]}
          />
          <Tools
            dates
            filters={[
              "In Stock",
              "Low Stock",
              "Out of Stock",
              ...stock.map((i) => i.category),
            ]}
            placeholder="Search item, category, code or HSN"
          >
            {(test) => (
              <GridTable
                headers={inventoryHead}
                rows={stock
                  .filter((i) =>
                    test(
                      [i.name, i.category, i.code, i.hsn].join(" "),
                      stockState(i) + "|" + i.category,
                      new Date(Date.UTC(2026, 11, 29 - i.age))
                        .toISOString()
                        .slice(0, 10),
                    ),
                  )
                  .map((i) => [
                    i.name,
                    i.category,
                    i.qty + " " + i.unit,
                    i.hsn,
                    money(i.rate),
                    money(i.rate * i.qty),
                    i.age + " d",
                  ])}
              />
            )}
          </Tools>
        </>
      ) : rfq || tab === "grn" ? (
        <>
          <Cards
            data={[
              ["Total " + label + "s", orders.length],
              [
                "Approved",
                orders.filter((o) =>
                  rfq ? state(o) === "approved" : received(o),
                ).length,
              ],
              ["Pending", orders.filter(pending).length],
            ]}
          />
          <Tools
            dates
            filters={orders.map(state)}
            placeholder={"Search " + label + " number or supplier"}
          >
            {(test) => (
              <GridTable
                headers={[
                  label + " Number",
                  "Created on",
                  "Items",
                  "Total Quantity",
                  "Supplier",
                  "Status",
                  "Action",
                ]}
                rows={orders
                  .filter((o) =>
                    test(
                      (rfq ? o.rfq : o.grn) + " " + o.supplier,
                      state(o),
                      o.date,
                    ),
                  )
                  .map((o) => [
                    rfq ? o.rfq : o.grn,
                    dateLabel(o.date),
                    o.items.length + " items",
                    qty(o),
                    o.supplier,
                    <Tag key="tag" label={state(o)} />,
                    <div key="actions" className="row end">
                      {!rfq && o.status === "Approved" && (
                        <button
                          className="btn2 sm"
                          onClick={() => view(o, "convert")}
                        >
                          Convert Purchase
                        </button>
                      )}
                      <button className="btn2 sm" onClick={() => view(o)}>
                        {pending(o)
                          ? "Review"
                          : rfq
                            ? "Open"
                            : o.status === "Converted"
                              ? "View Invoice"
                              : "View"}
                      </button>
                      {!rfq && o.status === "Converted" && (
                        <button
                          title="Download invoice CSV"
                          onClick={() => invoice(o)}
                        >
                          <Download />
                        </button>
                      )}
                    </div>,
                  ])}
              />
            )}
          </Tools>
        </>
      ) : tab === "purchase" ? (
        <History store={s} view={view} />
      ) : tab === "sales" ? (
        <>
          <Cards
            data={[
              ["Total Sales", money(salesValue(s))],
              ["Pending SOs", s.sales.length - completed.length],
              ["Completed orders", completed.length],
            ]}
          />
          <Tools
            placeholder="Search customer or order"
            filters={["Pending", "Completed"]}
            dates
            download={{ name: "sales", head: salesHead }}
          >
            {(test) => (
              <GridTable
                headers={[...salesHead, "Action"]}
                rows={s.sales
                  .filter((x) =>
                    test(x.customer + " " + x.id, x.status, x.date),
                  )
                  .map((x) => [
                    x.id,
                    dateLabel(x.date),
                    x.customer,
                    x.qty,
                    money(x.amount),
                    <Tag key="status" label={x.status} />,
                    <button key="view" className="link" onClick={() => pick(x)}>
                      View
                    </button>,
                  ])}
              />
            )}
          </Tools>
        </>
      ) : (
        <>
          <div className="between">
            <h2>Store Reports</h2>
            <button
              className="primary"
              onClick={() =>
                csv(s.code + "-summary", [
                  ["Report", "Records", "Value INR"],
                  ...summary,
                ])
              }
            >
              <Download />
              Export summary
            </button>
          </div>
          <GridTable
            headers={["Report", "Records", "Value", "Action"]}
            rows={summary.map(([t, n, v], j) => [
              t,
              n,
              money(Number(v)),
              <button
                className="link"
                key="open"
                onClick={() =>
                  move(base + ["inventory", "purchase", "sales"][j])
                }
              >
                View details
              </button>,
            ])}
          />
        </>
      )}
      {sale && (
        <Modal title={sale.id} close={() => pick(undefined)}>
          <h2>{sale.customer}</h2>
          <p>
            {dateLabel(sale.date)} · {sale.qty} units · {money(sale.amount)}
          </p>
          <Tag label={sale.status} />
        </Modal>
      )}
      {doc && (
        <Modal
          title={
            action === "convert"
              ? "Convert Purchase"
              : rfq
                ? doc.rfq
                : doc.grn + " · " + doc.invoice
          }
          close={() => select(undefined)}
        >
          <div className="between">
            <h2>{doc.supplier}</h2>
            <Tag label={state(doc)} />
          </div>
          <p>
            {doc.rfq} · {dateLabel(doc.date)} · {s.name}
          </p>
          {!rfq && (
            <div className="between">
              {doc.invoice} · {dateLabel(invDate(doc))}
              <button className="link" onClick={() => invoice(doc)}>
                <Download />
                Invoice CSV
              </button>
            </div>
          )}
          {items(doc, !rfq)}
          {!rfq && (
            <div className="between">
              <span>Taxable {money(total(doc.items))}</span>
              <span>GST 18% {money(orderValue(doc) - total(doc.items))}</span>
              <b>Total {money(orderValue(doc))}</b>
            </div>
          )}
          {doc.reason && state(doc) === "rejected" && (
            <p>Reason: {doc.reason}</p>
          )}
          {action ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const value = String(
                  new FormData(e.currentTarget).get("value"),
                ).trim();
                if (value) commit(action, value);
              }}
            >
              <label>
                {action === "reject" ? "Rejection reason" : "Invoice date"}
                <input
                  name="value"
                  required
                  pattern={action === "reject" ? ".*\\S.*" : undefined}
                  type={action === "reject" ? "text" : "date"}
                  defaultValue={action === "convert" ? doc.date : ""}
                />
              </label>
              <footer>
                <button type="button" className="btn2" onClick={() => set("")}>
                  Back
                </button>
                <button className="primary">
                  {action === "reject"
                    ? "Confirm rejection"
                    : "Confirm Purchase"}
                </button>
              </footer>
            </form>
          ) : pending(doc) ? (
            <>
              <p>
                {rfq
                  ? "Approval allows Sales or Purchase employees to create a GRN."
                  : "Approving this GRN adds the listed quantities to inventory."}
              </p>
              <footer>
                <button className="danger" onClick={() => set("reject")}>
                  Reject
                </button>
                <button className="primary" onClick={() => commit("approve")}>
                  Approve {label}
                </button>
              </footer>
            </>
          ) : !rfq && doc.status === "Approved" ? (
            <button className="primary" onClick={() => set("convert")}>
              Convert Purchase
            </button>
          ) : null}
        </Modal>
      )}
    </>
  );
  function ordersCount(status: string) {
    return s.orders.filter((o) => o.status === status).length;
  }
}
function History({ store, view }: { store: Store; view: (o: Order) => void }) {
  const all = purchases(store).sort((a, b) =>
    invDate(b).localeCompare(invDate(a)),
  );
  const vendors = [...new Set(all.map((o) => o.code))];
  const [expanded, expand] = useState(
      location.hash.split("/")[4] || vendors[0],
    ),
    [chosen, choose] = useState(""),
    [more, show] = useState(false);
  const head = [
    "Supplier",
    "Total Invoices",
    "Total Purchase Value",
    "Recent Invoice Date",
  ];
  return (
    <>
      <Cards
        data={[
          ["Total Suppliers", vendors.length],
          ["Total Invoices", all.length],
          ["Total Purchase Value", money(purchaseValue(store))],
        ]}
      />
      <h2>Vendor-wise Purchase History</h2>
      <Tools
        dates
        filters={all.map((o) => o.supplier)}
        placeholder="Search supplier, code or invoice"
        download={{ name: "purchases", head }}
      >
        {(test) => {
          const filtered = all.filter((o) =>
            test(
              [o.supplier, o.code, o.invoice, o.rfq].join(" "),
              o.supplier,
              invDate(o),
            ),
          );
          return (
            <div className="box tablewrap history">
              <table>
                <thead>
                  <tr>
                    {head.map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...new Set(filtered.map((o) => o.code))].map((code) => {
                    const list = filtered.filter((o) => o.code === code),
                      first = list[0],
                      current = list.find((o) => o.id === chosen) || first,
                      isOpen = expanded === code;
                    return (
                      <Fragment key={code}>
                        <tr>
                          <td>
                            <button
                              className="row"
                              aria-expanded={isOpen}
                              onClick={() => {
                                expand(isOpen ? "" : code);
                                choose("");
                                show(false);
                              }}
                            >
                              {isOpen ? <ChevronDown /> : <ChevronRight />}
                              <span>
                                {first.supplier} <small>{code}</small>
                              </span>
                            </button>
                          </td>
                          <td>{list.length}</td>
                          <td>
                            {money(list.reduce((n, o) => n + orderValue(o), 0))}
                          </td>
                          <td>{dateLabel(invDate(first))}</td>
                        </tr>
                        {isOpen && (
                          <tr className="expanded">
                            <td colSpan={4}>
                              <div className="invoiceGrid">
                                <div>
                                  Invoices
                                  {list
                                    .slice(0, more ? list.length : 2)
                                    .map((o) => (
                                      <button
                                        className={
                                          "btn2 between " +
                                          (current === o ? "selected" : "")
                                        }
                                        key={o.id}
                                        onClick={() => choose(o.id)}
                                      >
                                        {o.invoice}
                                        {o === first && <small>Latest</small>}
                                      </button>
                                    ))}
                                  {list.length > 2 && (
                                    <button
                                      className="link"
                                      onClick={() => show(!more)}
                                    >
                                      {more ? "Show Less" : "View All Invoices"}
                                    </button>
                                  )}
                                </div>
                                <div>
                                  <b>Invoice: {current.invoice}</b>
                                  <small>
                                    Invoice date: {dateLabel(invDate(current))}{" "}
                                    · RFQ Number: {current.rfq}
                                  </small>
                                  {items(current)}
                                  <div className="row end">
                                    <button
                                      className="primary"
                                      onClick={() => view(current)}
                                    >
                                      View Full Purchase Details
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {!filtered.length && (
                    <tr>
                      <td colSpan={4} className="empty">
                        No purchases found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          );
        }}
      </Tools>
    </>
  );
}
