import { useState, useRef, useEffect } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Trash2,
  Printer,
  Plus,
  X,
  Check,
  Cuboid,
  Search,
} from "lucide-react";
import type { IMSUser } from "../auth/contracts";
import { button, primary, input, panel } from "../inventory/styles";
import {
  blank,
  linesToItems,
  date,
  emptyVendor,
  requests,
  spreadsheet,
  totals,
  message,
  type Vendor,
} from "./model";
import { protectedRequest } from "../auth/session";
import { object, scoped } from "../purchase/api";
import { save } from "./service";
import Document from "./Document";
import s from "./rfq.module.css";

function today() {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
const vendorLabels = {
  name: "Supplier name",
  address: "Billing Address",
  email: "Email",
  contact: "Contact Person",
  phone: "Phone Number",
  gst: "GST number",
  po: "P.O Number",
};
const cols = {
  name: "Item Name",
  spec: "Specification Requirement",
  unit: "Unit",
  qty: "Required Qty.",
};
type Batch = ReturnType<typeof requests>;
export default function Editor({
  user,
  records,
  back,
}: {
  user: IMSUser;
  records: {
    id: string;
    supplierName?: string | null;
    billingAddress?: string | null;
    supplierGstin?: string | null;
  }[];
  back: () => void;
}) {
  const [lines, setLines] = useState(() => Array.from({ length: 4 }, blank)),
    [vendorStep, step] = useState(false),
    [delivery, address] = useState(""),
    [rfqDate, start] = useState(today),
    [requiredBy, end] = useState(today);
  const [vendors, select] = useState<Vendor[]>([]),
    [draft, edit] = useState<Vendor>(),
    [query, search] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [saved, confirm] = useState<Batch>([]),
    [remaining, pending] = useState<Batch>([]);

  const sending = useRef(false),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (saved.length && !remaining.length) {
      const t = setTimeout(() => window.print(), 200);
      return () => clearTimeout(t);
    }
  }, [saved, remaining]);
  const options = Array.from(
    new Map(
      records
        .filter((x) => x.supplierName)
        .map((r) => [r.supplierName!.toLowerCase(), r]),
    ).values(),
  )
    .filter(
      (r) =>
        r.supplierName!.toLowerCase().includes(query.trim().toLowerCase()) &&
        !vendors.some(
          (v) => v.name.toLowerCase() === r.supplierName!.toLowerCase(),
        ),
    )
    .slice(0, 8);
  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = Object.fromEntries(
      Object.keys(emptyVendor).map((k) => [k, String(f.get(k) ?? "").trim()]),
    ) as Vendor;
    if (
      !v.name ||
      !v.po ||
      vendors.some((x) => x.name.toLowerCase() === v.name.toLowerCase())
    )
      return fail("Enter a unique supplier name and P.O number.");
    select([...vendors, v]);
    edit(undefined);
    fail("");
    search("");
  }
  async function importFile(f: File) {
    lock(true);
    fail("");
    try {
      if (!/\.xlsx$/i.test(f.name) || f.size > 2097152)
        throw Error("Choose an .xlsx file up to 2 MB.");
      const { readSheet } = await import("read-excel-file/browser");
      const imported = spreadsheet(await readSheet(f, { worker: false }));
      const used = lines.filter(
        (l) => l.name || l.spec || l.qty || l.unit || l.code,
      );
      if (used.length + imported.length > 500)
        throw Error("Keep up to 500 rows per RFQ.");
      setLines([...used, ...imported]);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  function next() {
    try {
      linesToItems(lines);
      if (!rfqDate || !requiredBy || requiredBy < rfqDate)
        throw Error("Check RFQ and required dates.");
      fail("");
      step(true);
      window.scrollTo(0, 0);
    } catch (e) {
      fail(message(e));
    }
  }
  async function submit() {
    if (sending.current) return;
    sending.current = true;
    lock(true);
    fail("");
    try {
      let company = user.company_name?.trim();
      if (!company) {
        const ctx = scoped(
          user,
          object(await protectedRequest("dashboard-USER")),
        );
        const name = object(ctx.company).company_name;
        if (
          String(object(ctx.company).id) !== String(user.company_id) ||
          typeof name !== "string" ||
          !name.trim()
        )
          throw Error(
            "Company details unavailable. Refresh your employee profile.",
          );
        company = name.trim();
      }
      const batch = requests(
        {
          companyName: company.trim(),
          deliveryAddress: delivery.trim(),
          rfqDate,
          requiredBy,
          items: linesToItems(lines),
        },
        vendors,
      );
      const done: Batch = [];
      for (const item of batch) {
        try {
          done.push(await save(item, user));
        } catch (e) {
          if (done.length) {
            pending(batch.slice(done.length));
            confirm(done);
            window.scrollTo(0, 0);
          }
          throw Error(message(e) + " Check the RFQ list before resubmitting.");
        }
      }
      confirm(done);
      window.scrollTo(0, 0);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
      sending.current = false;
    }
  }
  const alert = error && (
    <p role="alert" className="text-danger">
      {error}
    </p>
  );
  if (saved.length)
    return (
      <>
        <div className={s.bar}>
          <button className={button} onClick={back}>
            Back to RFQs
          </button>
          <p role="status">{saved.length} RFQ(s) saved</p>
          <button className={primary} onClick={() => window.print()}>
            <Printer />
            Print saved RFQs
          </button>
        </div>
        {alert}
        {remaining.length > 0 && (
          <p>
            Unconfirmed or skipped suppliers ·{" "}
            {remaining.map((r) => r.supplierName).join(", ")}
          </p>
        )}
        {saved.map((r) => (
          <Document key={r.rfqNumber} data={r} />
        ))}
      </>
    );
  const items = vendorStep ? linesToItems(lines) : [];
  return (
    <fieldset
      disabled={busy}
      onChange={() => {
        if (error) fail("");
      }}
      className={s.editor}
    >
      <div>
        <h1 className={s.title}>New RFQ</h1>
        <p className={s.sub}>Creating a new RFQ</p>
      </div>
      <div className={s.dates}>
        <label>
          RFQ Number
          <input readOnly className={input} placeholder="Auto generated" />
        </label>
        {["RFQ Date*", "Required by"].map((k, i) => (
          <label key={k}>
            {k}
            <span>
              <CalendarDays />
              {date(i ? requiredBy : rfqDate)}
              <ChevronDown className="ml-auto" />
              <input
                aria-label={k}
                type="date"
                value={i ? requiredBy : rfqDate}
                min={i ? rfqDate : undefined}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker?.();
                  } catch {
                    /* Native control remains available. */
                  }
                }}
                onChange={(e) => {
                  const v = e.target.value;
                  if (i) end(v);
                  else {
                    start(v);
                    if (requiredBy < v) end(v);
                  }
                }}
              />
            </span>
          </label>
        ))}
      </div>
      <div className={s.steps}>
        {["List Items", "Add Vendor (optional)"].map((label, i) => (
          <button
            key={label}
            aria-current={i === Number(vendorStep) ? "step" : undefined}
            data-complete={i === 0 && vendorStep}
            onClick={() => {
              if (i) next();
              else {
                step(false);
                fail("");
              }
            }}
          >
            <span>{!i && vendorStep && <Check />}</span>
            {label}
          </button>
        ))}
      </div>
      {!vendorStep ? (
        <>
          <div className={s.bar}>
            <h2 className={s.heading}>Item Details</h2>
            <input
              ref={file}
              type="file"
              hidden
              accept=".xlsx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importFile(f);
                e.target.value = "";
              }}
            />
            <button
              className={button}
              title="First sheet · Item Name, Specification Requirement, Unit, Required Qty, Item Code"
              onClick={() => file.current?.click()}
            >
              Import from Excel
            </button>
          </div>
          <datalist id="units">
            {[
              "Meter",
              "Piece",
              "Kg",
              "Box",
              "Roll",
              "Set",
              "Litre",
              "Pair",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </datalist>
          <div className={s.table + " " + s.lines}>
            <div className={s.head}>
              <span>S No.</span>
              {Object.values(cols).map((c) => (
                <span key={c}>{c}</span>
              ))}
              <span>Action</span>
            </div>
            {lines.map((l, i) => (
              <div className={s.row} key={l.id}>
                <span data-label="S No.">{i + 1}</span>
                {(Object.keys(cols) as Array<keyof typeof cols>).map((k) => (
                  <label key={k} data-label={cols[k]}>
                    <input
                      className={input}
                      aria-label={cols[k] + " " + (i + 1)}
                      list={k === "unit" ? "units" : undefined}
                      inputMode={k === "qty" ? "decimal" : "text"}
                      placeholder={
                        {
                          name: "Enter the Item Name",
                          spec: "Enter specification",
                          unit: "Meter",
                          qty: "Qty",
                        }[k]
                      }
                      value={l[k]}
                      onChange={(e) =>
                        setLines(
                          lines.map((x) =>
                            x === l ? { ...x, [k]: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    {k === "spec" && l.name && (
                      <details>
                        <summary className="cursor-pointer text-grid text-secondary mt-2">
                          Product details
                        </summary>
                        {(["brand", "family", "hsnCode"] as const).map(
                          (field) => (
                            <input
                              key={field}
                              aria-label={field + " " + (i + 1)}
                              placeholder={
                                field === "hsnCode" ? "HSN code" : field
                              }
                              className={input + " mt-2"}
                              value={l[field] ?? ""}
                              onChange={(e) =>
                                setLines(
                                  lines.map((x) =>
                                    x === l
                                      ? { ...x, [field]: e.target.value }
                                      : x,
                                  ),
                                )
                              }
                            />
                          ),
                        )}
                      </details>
                    )}
                    {k === "name" && l.name && (
                      <input
                        aria-label={"Item code " + (i + 1)}
                        className={input + " mt-2"}
                        placeholder="Code (defaults to name)"
                        value={l.code}
                        onChange={(e) =>
                          setLines(
                            lines.map((x) =>
                              x === l ? { ...x, code: e.target.value } : x,
                            ),
                          )
                        }
                      />
                    )}
                  </label>
                ))}
                <button
                  className="justify-self-end p-2 hover:text-danger"
                  aria-label={"Delete row " + (i + 1)}
                  onClick={() =>
                    setLines(
                      lines.length === 1
                        ? [blank()]
                        : lines.filter((x) => x !== l),
                    )
                  }
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </div>
          <div className={s.form}>
            <label>
              Delivery address *
              <input
                className={input}
                value={delivery}
                onChange={(e) => address(e.target.value)}
              />
            </label>
          </div>
          {alert}
          <div className={s.bar}>
            <button
              className={button}
              disabled={lines.length >= 500}
              onClick={() => setLines([...lines, blank()])}
            >
              <Plus />
              Add row
            </button>
            <div className={s.actions}>
              <button className={button} onClick={back}>
                <X />
                Cancel
              </button>
              <button className={primary} onClick={next}>
                <ChevronRight />
                Save and add Supplier
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <section>
            <h2 className={s.heading}>Select Suppliers</h2>
            <div className={s.chips}>
              {vendors.map((v) => (
                <div key={v.name}>
                  <Cuboid />
                  {v.name}
                  <button
                    aria-label={"Remove " + v.name}
                    onClick={() => select(vendors.filter((x) => x !== v))}
                  >
                    <X />
                  </button>
                </div>
              ))}
              <label className={s.search}>
                <Search />
                <input
                  type="search"
                  value={query}
                  placeholder="Search Supplier"
                  aria-label="Search Supplier"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <button
                className={button + " ml-auto"}
                disabled={!!draft}
                onClick={() => edit({ ...emptyVendor, name: query.trim() })}
              >
                <Plus /> Add New Supplier
              </button>
            </div>
            {query && !draft && (
              <div className={s.actions}>
                {options.length
                  ? options.map((r) => (
                      <button
                        key={r.id}
                        className={button}
                        onClick={() =>
                          edit({
                            ...emptyVendor,
                            name: r.supplierName!,
                            address: r.billingAddress ?? "",
                            gst: r.supplierGstin ?? "",
                          })
                        }
                      >
                        {r.supplierName}
                      </button>
                    ))
                  : "No matching suppliers in RFQ history."}
              </div>
            )}
          </section>
          {draft ? (
            <form onSubmit={add} className={panel}>
              <h2 className={s.title}>Supplier Details</h2>
              <div className={s.form}>
                {(Object.keys(emptyVendor) as Array<keyof Vendor>).map((k) => (
                  <label key={k}>
                    {vendorLabels[k]}
                    {["name", "po"].includes(k) && " *"}
                    <input
                      className={input}
                      name={k}
                      defaultValue={draft[k]}
                      type={
                        k === "email" ? "email" : k === "phone" ? "tel" : "text"
                      }
                      required={["name", "po"].includes(k)}
                      maxLength={k === "gst" ? 15 : k === "po" ? 100 : 255}
                      placeholder="Type here"
                    />
                  </label>
                ))}
                <div className={s.actions}>
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      edit(undefined);
                      fail("");
                    }}
                  >
                    Cancel
                  </button>
                  <button className={primary}>
                    <Plus />
                    Add Supplier
                  </button>
                </div>
              </div>
              {alert}
            </form>
          ) : (
            <>
              <section>
                <h2 className={s.heading}>Overview</h2>
                <div className={s.summary}>
                  {[
                    "RFQ Number",
                    "Items",
                    "Required Quantity",
                    "Requirement Date",
                  ].map((k, i) => (
                    <div key={k}>
                      <p>{k}</p>
                      <strong>
                        {
                          [
                            "Auto",
                            items.length,
                            totals(items),
                            date(requiredBy),
                          ][i]
                        }
                      </strong>
                    </div>
                  ))}
                </div>
              </section>
              <details
                ref={(node) => {
                  if (node && !delivery.trim()) node.open = true;
                }}
              >
                <summary className="cursor-pointer text-grid text-secondary">
                  Delivery · {delivery.trim() || "Enter delivery details"}
                </summary>
                <div className={s.form}>
                  <label>
                    Delivery address *
                    <input
                      className={input}
                      value={delivery}
                      onChange={(e) => address(e.target.value)}
                    />
                  </label>
                </div>
              </details>
              {vendors.length > 1 && (
                <p>
                  This creates {vendors.length} separate RFQs, one per supplier.
                </p>
              )}
              {alert}
              <div className={s.actions}>
                <button className={button} onClick={back}>
                  <X />
                  Cancel
                </button>
                <button className={primary} onClick={submit}>
                  <Printer />
                  {busy ? "Saving…" : "Save & print RFQ"}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </fieldset>
  );
}
