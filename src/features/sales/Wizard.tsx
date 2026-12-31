import { useRef, useEffect, useState, type FormEvent } from "react";
import {
  SquareChartGantt,
  Check,
  ArrowLeft,
  Plus,
  X,
  Trash2,
} from "lucide-react";
import type { IMSUser } from "../auth/contracts";
import { type Person, money } from "./model";
import {
  type Request,
  type Extra,
  type Stock,
  type Selection,
  fields,
  catalog,
  customerList,
  review,
  payload,
} from "./operations";

const initial: Selection = { id: "", quantity: "1", price: "" };
type Props = {
  user: IMSUser;
  clearError: () => void;
  selected?: Person;
  set: (p: Person | undefined) => void;
  create: () => void;
  close: () => void;
  submit: (p: Person, request: Request) => void;
  busy: boolean;
  error: string;
};
export function Wizard({
  user,

  selected: c,
  clearError,
  set,
  create,
  close,
  submit,
  busy,
  error,
}: Props) {
  const [direct, toggle] = useState(false),
    [step, go] = useState(0),
    [extra, change] = useState<Extra>({}),
    [rows, edit] = useState([initial]),
    [stocks, load] = useState<Stock[]>([]),
    [warning, warn] = useState("Loading products…"),
    [attempt, retry] = useState(0),
    [term, filter] = useState(""),
    [category, chooseCategory] = useState(""),
    [problem, fail] = useState("");
  useEffect(() => {
    if (!user.permissions.sales) return;
    const ctrl = new AbortController();
    catalog(user, ctrl.signal)
      .then((s) => {
        if (!ctrl.signal.aborted) {
          load(s);
          warn(s.length ? "" : "No products available for this store.");
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted)
          warn("Catalog unavailable. Retry before submitting.");
      });
    return () => ctrl.abort();
  }, [user, attempt]);
  const [customerQuery, lookup] = useState(""),
    [remote, receive] = useState<Person[]>([]),
    [customerError, report] = useState(""),
    [customerAttempt, repeat] = useState(0);
  const [preview, display] = useState<Awaited<ReturnType<typeof review>>>(),
    [checking, check] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(
      () =>
        customerList(user, customerQuery, ctrl.signal)
          .then((data) => {
            if (!ctrl.signal.aborted) {
              receive(data);
              report("");
            }
          })
          .catch((e) => {
            if (!ctrl.signal.aborted) {
              receive([]);
              report(e.message);
            }
          }),
      customerQuery ? 250 : 0,
    );
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [user, customerQuery, customerAttempt]);
  const customers = [
    ...new Map([...remote, ...(c ? [c] : [])].map((v) => [v.id, v])).values(),
  ];
  const options = stocks.filter(
    (v) =>
      (!v.status || ["GOOD", "IN_STOCK", "LOW_STOCK"].includes(v.status)) &&
      (v.available == null || v.available > 0) &&
      (!category || v.category === category) &&
      [v.name, v.code, v.id]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  const items = rows.map((r) => {
    const v = stocks.find((s) => s.id === Number(r.id));
    const price = r.price !== "" ? Number(r.price) : v?.rate;
    const subtotal =
      price == null ? null : Math.round(price * 100) * Number(r.quantity);
    const gst =
      subtotal == null || v?.tax == null
        ? null
        : Math.round((subtotal * v.tax) / 100);
    return { v, price, subtotal, gst };
  });
  const subtotal = items.every((i) => i.subtotal != null)
    ? items.reduce((s, i) => s + (i.subtotal ?? 0), 0)
    : null;
  const gst = items.every((i) => i.gst != null)
    ? items.reduce((s, i) => s + (i.gst ?? 0), 0)
    : null;
  const format = (v: number | null) =>
    v == null ? "Calculated by server" : money(v / 100);
  const values = {
    customer_po_number: c?.po,
    billing_address: c?.address,
    ...extra,
  };
  const keys = (Object.keys(fields) as (keyof Extra)[]).filter(
    (k) => direct !== (k === "valid_till"),
  );
  async function next(e: FormEvent) {
    e.preventDefault();
    if (controller.current || busy) return;
    fail("");
    if (!c) return fail("Select a customer or create a new one.");
    if (step === 0) {
      go(1);
      return;
    }
    try {
      if (warning) return fail(warning);
      if (rows.some((r) => !stocks.some((s) => s.id === Number(r.id))))
        return fail("Choose a stock ID from this store.");
      const priced = rows.map((row, i) => ({
        ...row,
        price: row.price.trim() || items[i].v?.rate?.toString() || "",
      }));
      if (priced.some((row) => !row.price))
        return fail("Enter a unit price for products without a listed rate.");
      const body = payload(c, direct, priced, values, stocks);
      if (step === 1) {
        const ctrl = new AbortController();
        controller.current = ctrl;
        check(true);
        try {
          const result = await review(body, ctrl.signal);
          if (ctrl.signal.aborted) return;
          display(result);
        } finally {
          controller.current = null;
          if (!ctrl.signal.aborted) check(false);
        }
        go(2);
        window.scrollTo(0, 0);
      } else if (preview) submit(c, body);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Review your products.");
    }
  }
  function update(i: number, v: Partial<Selection>) {
    edit(rows.map((r, j) => (i === j ? { ...r, ...v } : r)));
    fail("");
  }
  const title = direct ? "Sales Order" : "Quotation";
  return (
    <form
      className="stack wizard"
      onChange={() => {
        if (error) clearError();
        if (problem) fail("");
      }}
      onSubmit={next}
    >
      <div className="row">
        <h1 className="heading">
          <span>
            <SquareChartGantt />
          </span>
          {title}
          {step === 2 ? " · Draft" : ""}
        </h1>
        {step === 0 && (
          <label className="direct">
            <input
              type="checkbox"
              checked={direct}
              onChange={(e) => toggle(e.target.checked)}
            />
            Directly Convert to Sales Order
          </label>
        )}
      </div>
      <div className="steps">
        {["Client Intake", "Requirements", "Review"].map((t, i) => (
          <div
            key={t}
            data-active={i <= step}
            aria-current={i === step ? "step" : undefined}
          >
            <span>{t}</span>
          </div>
        ))}
      </div>
      <fieldset
        disabled={checking || busy}
        className="box stack min-w-0"
        key={step}
      >
        {step === 0 ? (
          <div className="fields">
            <label>
              Client Type
              <input value="Customer" readOnly />
            </label>
            <div>
              <input
                type="search"
                aria-label="Find customer"
                placeholder="Search customers"
                value={customerQuery}
                onChange={(e) => {
                  lookup(e.target.value);
                  receive([]);
                  report("");
                  set(undefined);
                  change({});
                }}
              />
              {customerError && (
                <p role="alert">
                  {customerError}
                  <button type="button" onClick={() => repeat((n) => n + 1)}>
                    Retry customers
                  </button>
                </p>
              )}
              <label htmlFor="sales-company">Company Name</label>
              <div className="company-input">
                <select
                  id="sales-company"
                  required
                  value={c?.id || ""}
                  onChange={(e) => {
                    set(customers.find((p) => p.id === e.target.value));
                    change({});
                  }}
                >
                  <option value="">Select customer</option>
                  {customers.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} · {p.code || p.id}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    change({});
                    create();
                  }}
                >
                  <Plus />
                  New Client
                </button>
              </div>
            </div>
            {c &&
              [
                ["Contact Person", c.contact],
                ["Phone", c.phone],
                ["Email", c.email],
                ["Address", c.address],
                ["GST No.", c.gst],
              ].map(
                ([k, v]) =>
                  v && (
                    <label key={k}>
                      {k}
                      <input readOnly value={v} />
                    </label>
                  ),
              )}
            {keys.map((k) => (
              <label key={k}>
                {fields[k]}
                <input
                  type={
                    k === "valid_till" || k === "expected_delivery_date"
                      ? "date"
                      : "text"
                  }
                  maxLength={2000}
                  placeholder="Optional"
                  value={values[k] || ""}
                  onChange={(e) => change({ ...extra, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
        ) : (
          <>
            <div>
              <strong>
                {c?.name} · {c?.code}
              </strong>
              {step === 2 &&
                keys.map(
                  (k) =>
                    values[k] && (
                      <p key={k}>
                        {fields[k]} · {values[k]}
                      </p>
                    ),
                )}
            </div>
            {step === 1 && (
              <div className="stack">
                {warning ? (
                  <p role="status">
                    {warning}{" "}
                    {warning !== "Loading products…" && (
                      <button
                        type="button"
                        onClick={() => {
                          warn("Loading products…");
                          retry((n) => n + 1);
                        }}
                      >
                        Retry catalog
                      </button>
                    )}
                  </p>
                ) : (
                  <>
                    <div className="row">
                      <input
                        type="search"
                        aria-label="Find product"
                        placeholder="Product, code, brand or SKU"
                        value={term}
                        onChange={(e) => filter(e.target.value)}
                      />
                      <select
                        aria-label="Product category"
                        value={category}
                        onChange={(e) => chooseCategory(e.target.value)}
                      >
                        <option value="">All categories</option>
                        {[
                          ...new Set(
                            stocks.map((s) => s.category).filter(Boolean),
                          ),
                        ].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <p className="hint">
                      Choose a stock ID or select an item. Leave price blank to
                      use the listed rate.
                    </p>
                  </>
                )}
              </div>
            )}
            {rows.map((r, i) => {
              const { v, price } = items[i];
              const server = preview?.items.find(
                (x) => x.stock_id === Number(r.id),
              );
              return step === 1 ? (
                <div className="stock-row" key={i}>
                  <label className="product-picker">
                    Item
                    <select
                      aria-label={"Item " + (i + 1)}
                      value={v?.id || ""}
                      onChange={(e) =>
                        update(i, { id: e.target.value, price: "" })
                      }
                    >
                      <option value="">
                        {options.length
                          ? "Select product"
                          : "No matching products"}
                      </option>
                      {(v && !options.includes(v)
                        ? [v, ...options]
                        : options
                      ).map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name} · #{o.id} · {o.available ?? "—"} {o.unit} ·{" "}
                          {money(o.rate ?? null)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <datalist id={"stock-options-" + i}>
                    {options.map((o) => (
                      <option value={o.id} key={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </datalist>
                  <label>
                    Stock ID
                    <input
                      aria-label="Stock ID"
                      list={"stock-options-" + i}
                      inputMode="numeric"
                      pattern="[1-9][0-9]*"
                      required
                      value={r.id}
                      onChange={(e) =>
                        update(i, { id: e.target.value, price: "" })
                      }
                    />
                  </label>
                  <label>
                    Quantity
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={r.quantity}
                      onChange={(e) => update(i, { quantity: e.target.value })}
                    />
                  </label>
                  <label>
                    Unit price (₹)
                    <input
                      type="number"
                      min="0"
                      step=".01"
                      placeholder={v?.rate?.toString() || "Stock rate"}
                      value={r.price}
                      onChange={(e) => update(i, { price: e.target.value })}
                    />
                  </label>
                  <label>
                    GST
                    <input
                      readOnly
                      value={v?.tax == null ? "Auto" : v.tax + "%"}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={rows.length === 1}
                    aria-label={"Remove product " + (i + 1)}
                    onClick={() => {
                      edit(rows.filter((_, j) => j !== i));
                      fail("");
                    }}
                  >
                    <Trash2 />
                  </button>
                  {v && (
                    <small>
                      {[
                        v.name,
                        v.code,
                        v.unit,
                        v.hsn && "HSN " + v.hsn,
                        v.status,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      {v.available != null ? " · Available " + v.available : ""}
                    </small>
                  )}
                </div>
              ) : (
                <div className="row" key={i}>
                  <span>
                    {v?.name || "Stock " + r.id} × {r.quantity} ·{" "}
                    {money(server?.unit_price ?? price ?? null)}
                  </span>
                  <span>
                    GST {money(server?.gst_amount ?? null)} ·{" "}
                    {money(server?.amount ?? null)}
                  </span>
                </div>
              );
            })}
            {step === 1 && (
              <div className="row">
                <button
                  type="button"
                  disabled={rows.length >= 200}
                  onClick={() => edit([...rows, initial])}
                >
                  <Plus />
                  Add Product
                </button>
                <span>{rows.length} / 200</span>
              </div>
            )}
            <div className="sale-totals">
              {["Subtotal", "Total GST", "Grand Total"].map((k, i) => (
                <div key={k}>
                  <small>{k}</small>
                  <strong>
                    {step === 2 && preview
                      ? money(
                          [
                            preview.subtotal,
                            preview.gst_amount,
                            preview.total_amount,
                          ][i],
                        )
                      : format(
                          [
                            subtotal,
                            gst,
                            subtotal == null || gst == null
                              ? null
                              : subtotal + gst,
                          ][i],
                        )}
                  </strong>
                </div>
              ))}
            </div>
          </>
        )}
      </fieldset>
      {(problem || error) && <p role="alert">{problem || error}</p>}
      <div className="row">
        <button
          type="button"
          disabled={busy || checking}
          onClick={() => {
            fail("");
            if (step) {
              display(undefined);
              go(step - 1);
            } else close();
          }}
        >
          <ArrowLeft />
          {step ? "Back" : "Sales"}
        </button>
        <div className="actions">
          <button type="button" disabled={busy || checking} onClick={close}>
            <X />
            Cancel
          </button>
          <button key={step} className="primary" disabled={busy || checking}>
            <Check />
            {checking
              ? "Reviewing…"
              : busy
                ? "Submitting…"
                : ["Add Product", "Review", "Create " + title][step]}
          </button>
        </div>
      </div>
    </form>
  );
}
