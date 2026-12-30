import { useId, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  Plus,
  Trash2,
  SquareChartGantt,
  X,
} from "lucide-react";
import Link from "next/link";
import Dialog from "@/components/workspace/Dialog";
import {
  blank,
  make,
  money,
  names,
  total,
  advance,
  qty,
  type Person,
  type Line,
  type Doc,
  type Kind,
} from "./model";
import { routes } from "./api";
export const saveLabel = routes.save ? "Save" : "Save draft";
export function ClientFields({
  value: p,
  set,
  clients = [],
  newClient,
}: {
  value: Person;
  set: (p: Person) => void;
  clients?: Person[];
  newClient?: () => void;
}) {
  const companyInput = useId();
  function field(
    k: keyof Person,
    label: string,
    placeholder = "Type",
    type = "text",
  ) {
    return (
      <label>
        {label}
        <input
          type={type}
          placeholder={placeholder}
          required={k !== "gst"}
          pattern={
            k === "phone"
              ? "[+]?[0-9]{10,15}"
              : k === "gst"
                ? "[0-9]{2}[A-Z0-9]{13}"
                : type === "text"
                  ? ".*\\S.*"
                  : undefined
          }
          title={
            k === "phone"
              ? "10 to 15 digits with optional +"
              : k === "gst"
                ? "15-character GSTIN"
                : undefined
          }
          maxLength={k === "address" ? 300 : 100}
          value={p[k]}
          onChange={(e) =>
            set({
              ...p,
              [k]: k === "gst" ? e.target.value.toUpperCase() : e.target.value,
            })
          }
        />
      </label>
    );
  }
  return (
    <>
      <label>
        Client Type
        <select
          value={p.type}
          onChange={(e) => set({ ...p, type: e.target.value })}
        >
          {["To Branch", "Customer", "Dealer"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <div>
        <label htmlFor={companyInput}>Company Name</label>
        <span className="company-input">
          <input
            id={companyInput}
            required
            pattern=".*\S.*"
            maxLength={120}
            list="companies"
            placeholder="Type name"
            value={p.name}
            onChange={(e) => {
              const name = e.target.value;
              const match = clients.find(
                (c) => c.name + " · " + (c.code || c.id) === name,
              );
              set(match || { ...(p.id ? blank : p), name });
            }}
          />
          {newClient && (
            <button type="button" onClick={newClient}>
              <Plus />
              New Client
            </button>
          )}
        </span>
        <datalist id="companies">
          {clients.map((c) => (
            <option key={c.id} value={c.name + " · " + (c.code || c.id)} />
          ))}
        </datalist>
      </div>
      {field("contact", "Contact Person", "Type Here")}
      {field("phone", "Phone", "Type", "tel")}
      {field("email", "Email", "Type", "email")}
      {field("address", "Address")}
    </>
  );
}
function GST({ p, set }: { p: Person; set: (p: Person) => void }) {
  return (
    <label>
      GST No.
      <input
        placeholder="Type"
        pattern="[0-9]{2}[A-Z0-9]{13}"
        title="15-character GSTIN"
        maxLength={15}
        value={p.gst}
        onChange={(e) => set({ ...p, gst: e.target.value.toUpperCase() })}
      />
    </label>
  );
}
export function Customer({
  close,
  submit,
  busy,
  error,
}: {
  close: () => void;
  submit: (p: Person) => void;
  busy: boolean;
  error: string;
}) {
  const [p, set] = useState(blank);
  return (
    <Dialog title="Create Customer" close={close}>
      <form
        className="sales fields single"
        onSubmit={(e) => {
          e.preventDefault();
          const id = crypto.randomUUID();
          submit({
            ...p,
            name: p.name.trim(),
            id,
            code: "C-" + id.slice(0, 8),
          });
        }}
      >
        <ClientFields value={p} set={set} />
        <GST p={p} set={set} />
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {saveLabel}
        </button>
      </form>
    </Dialog>
  );
}
const initial = { name: "", qty: 1, rate: 0, tax: 0 };
export function Lines({
  lines,
  set,
}: {
  lines: Line[];
  set: (v: Line[]) => void;
}) {
  return (
    <div className="stack">
      {lines.map((l, i) => (
        <div key={i} className="product">
          {(["name", "qty", "rate", "tax"] as const).map((k) => (
            <label key={k}>
              {
                {
                  name: "Product",
                  qty: "Quantity",
                  rate: "Rate (₹)",
                  tax: "GST (%)",
                }[k]
              }
              <input
                required
                type={k === "name" ? "text" : "number"}
                pattern={k === "name" ? ".*\\S.*" : undefined}
                maxLength={140}
                min={k === "qty" ? 1 : 0}
                max={k === "tax" ? 100 : k === "qty" ? 100000 : 10000000}
                step={k === "qty" ? 1 : 0.01}
                value={Number.isNaN(l[k]) ? "" : l[k]}
                onChange={(e) =>
                  set(
                    lines.map((r, j) =>
                      j === i
                        ? {
                            ...r,
                            [k]:
                              k === "name"
                                ? e.target.value
                                : e.target.valueAsNumber,
                          }
                        : r,
                    ),
                  )
                }
              />
            </label>
          ))}
          <button
            type="button"
            disabled={lines.length === 1}
            aria-label={"Remove product " + (i + 1)}
            onClick={() => set(lines.filter((_, j) => i !== j))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <div className="row">
        <button type="button" onClick={() => set([...lines, initial])}>
          <Plus />
          Add Product
        </button>
        <strong>Total {money(total(lines) || 0)}</strong>
      </div>
    </div>
  );
}
export function Review({ d }: { d: Doc }) {
  const c = d.customer;
  return (
    <div className="stack">
      <strong>
        {c.name} · {money(d.value)}
      </strong>
      <p>
        {[
          c.code,
          c.gst,
          c.contact,
          c.phone,
          c.email,
          c.address,
          d.po && "PO " + d.po,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {d.lines.map((l, i) => (
        <div className="row" key={i}>
          <span>
            {l.name} × {l.qty} · {money(l.rate)} + {l.tax}%
          </span>
          <strong>{money(total([l]))}</strong>
        </div>
      ))}
      {d.note && <p>{d.note}</p>}
      {d.eway && <p>E-way bill {d.eway}</p>}
    </div>
  );
}
type Base = {
  close: () => void;
  busy: boolean;
  submit: (d: Doc) => void;
  error: string;
};
export function Wizard({
  kind,
  clients,
  close,
  busy,
  submit,
  error,
  inventory,
  create,
  selected,
  set,
}: {
  kind: "QT" | "SO";
  clients: Person[];
  inventory: boolean;
  create: () => void;
  selected?: Person;
  set: (p: Person) => void;
} & Base) {
  const [step, go] = useState(0),
    [po, setPO] = useState(""),
    [lines, edit] = useState<Line[]>([initial]),
    [note, notes] = useState("");
  const p = selected || blank;
  const [review, show] = useState<Doc>();
  function next(e: FormEvent) {
    e.preventDefault();
    if (step === 2 && review) return submit(review);
    if (step === 1)
      show(
        make(
          kind,
          { ...p, name: p.name.trim(), id: p.id || crypto.randomUUID() },
          lines,
          note,
          po,
        ),
      );
    go(step + 1);
    window.scrollTo(0, 0);
  }
  return (
    <form className="stack wizard" onSubmit={next}>
      <h1 className="heading">
        <span>
          <SquareChartGantt />
        </span>
        {names[kind]}
      </h1>
      <div className="steps">
        {["Client Intake", "Requirements", "Review"].map((title, i) => (
          <div
            key={title}
            data-active={i <= step}
            aria-current={i === step ? "step" : undefined}
          >
            <span>{title}</span>
          </div>
        ))}
      </div>
      <div className="box" key={step}>
        {!step ? (
          <div className="fields">
            <ClientFields
              value={p}
              set={set}
              clients={clients}
              newClient={create}
            />
            <label>
              P.O Number (Optional)
              <input
                placeholder="Type"
                maxLength={60}
                value={po}
                onChange={(e) => setPO(e.target.value)}
              />
            </label>
            <GST p={p} set={set} />
          </div>
        ) : step === 1 ? (
          <div className="stack">
            <Lines lines={lines} set={edit} />
            <label>
              Notes (Optional)
              <input
                maxLength={400}
                value={note}
                onChange={(e) => notes(e.target.value)}
              />
            </label>
          </div>
        ) : (
          review && <Review d={review} />
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="row">
        {step ? (
          <button type="button" onClick={() => go(step - 1)}>
            <ArrowLeft />
            Back
          </button>
        ) : inventory ? (
          <Link className="btn" href="/workspace/user/inventory">
            <ArrowLeft />
            Inventory
          </Link>
        ) : (
          <button type="button" onClick={close}>
            <ArrowLeft />
            Sales
          </button>
        )}
        <div className="actions">
          <button type="button" onClick={close}>
            <X />
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            <Check />
            {["Add Product", "Review", saveLabel][step]}
          </button>
        </div>
      </div>
    </form>
  );
}
export type Action = Kind | "approve" | "bill" | "view";
export function ActionForm({
  d,
  action,
  close,
  busy,
  error,
  submit,
  next,
}: { d: Doc; action: Action; next?: () => void } & Base) {
  const [note, set] = useState(""),
    [lines, edit] = useState(d.lines.length ? d.lines : [initial]);
  const title =
    action === "approve"
      ? "Approve packing list"
      : action === "bill"
        ? "Fill E-way bill"
        : action === "view"
          ? names[d.kind]
          : "Create " + names[action];
  const field =
    action === "DC"
      ? "Transporter and vehicle"
      : action === "PL"
        ? "Packing instructions"
        : action === "RT"
          ? "Return reason"
          : action === "INV"
            ? "Invoice terms"
            : action === "bill"
              ? "E-way bill number"
              : "";
  return (
    <Dialog title={title} close={close}>
      <form
        className="sales stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (action === "view") return close();
          if (action === "approve")
            return submit({ ...d, status: "approved", draft: true });
          if (action === "bill")
            return submit({
              ...d,
              eway: note,
              status: "completed",
              draft: true,
            });
          submit(
            advance(
              d,
              action,
              note || d.note,
              lines.filter((l) => l.qty > 0),
            ),
          );
        }}
      >
        <p>
          {d.number} · {qty(d) || "N/A"} units
        </p>
        <Review d={d} />
        {action === "PL" && !d.lines.length && (
          <>
            <p>
              Enter products from the original order. The dashboard provides
              totals only.
            </p>
            <Lines lines={lines} set={edit} />
          </>
        )}
        {action === "RT" &&
          d.lines.map((l, i) => (
            <label key={i}>
              Return quantity · {l.name}
              <input
                type="number"
                min={0}
                max={l.qty}
                required
                value={lines[i].qty || 0}
                onChange={(e) =>
                  edit(
                    lines.map((v, j) =>
                      j === i ? { ...v, qty: Number(e.target.value) } : v,
                    ),
                  )
                }
              />
            </label>
          ))}
        {field && (
          <label>
            {field}
            <input
              required
              maxLength={action === "bill" ? 12 : 250}
              pattern={action === "bill" ? "[0-9]{12}" : ".*\\S.*"}
              placeholder={action === "bill" ? "12 digits" : "Type here"}
              value={note}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {action === "view" && next && (
          <button type="button" onClick={next}>
            {d.kind === "PL" ? "Create DC" : "Create Invoice"}
          </button>
        )}
        <button
          disabled={busy || (action === "RT" && !lines.some((l) => l.qty))}
          className="primary"
        >
          {action === "view" ? "Close" : saveLabel}
        </button>
      </form>
    </Dialog>
  );
}
