import { useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronUp,
  ReceiptText,
  ArrowUpFromLine,
} from "lucide-react";
import { type IMSUser } from "../auth/contracts";
import {
  type Data,
  scoped,
  object,
  read,
  store,
  arr,
  uuid,
  text,
  money,
} from "./api";
import { date, message } from "../rfq/model";
import { button, primary } from "../inventory/styles";
import { Grid, Invoice, Lines } from "./common";
import s from "./purchase.module.css";
import r from "../rfq/rfq.module.css";
export function purchasePath(u: IMSUser, id: string) {
  return store(u) + "purchases/invoices/" + uuid(id);
}
export function invoiceData(d: Data) {
  return { ...d, ...object(d.invoice), ...object(d.invoiceDetails) };
}
type Props = {
  user: IMSUser;
  rows: Data[];
  all: (code: string) => void;
  open: (id: string) => void;
};
function Panel({
  user,
  supplier,
  all,
  open,
}: { supplier: Data } & Omit<Props, "rows">) {
  const invoices = arr(supplier.invoices),
    [index, choose] = useState(0);
  const selected = invoices[index] ?? object(supplier.latestInvoice),
    id = text(selected.invoiceId ?? selected.grnId, "");
  const [data, set] = useState<Data>(),
    [error, fail] = useState("");
  useEffect(() => {
    const c = new AbortController();
    async function fetchDetails() {
      try {
        const raw = await read(user, purchasePath(user, id), c.signal);
        const d = scoped(user, invoiceData(raw));
        if ((d.invoiceId ?? d.grnId ?? id) !== id)
          throw Error("Invoice mismatch.");
        if (!c.signal.aborted) set(d);
      } catch (e) {
        if (!c.signal.aborted) fail(message(e));
      }
    }
    if (id) void fetchDetails();
    return () => c.abort();
  }, [id, user]);
  return (
    <div className={s.expand}>
      <div>
        Invoices
        <div className={s.options}>
          {invoices.slice(0, 2).map((v, i) => (
            <button
              key={i}
              aria-pressed={i === index}
              onClick={() => {
                if (i !== index) {
                  set(undefined);
                  fail("");
                  choose(i);
                }
              }}
            >
              <ReceiptText />
              {text(v.invoiceNumber)}
              {v.isLatest === true && <b>Latest</b>}
            </button>
          ))}
        </div>
        <button
          className="float-right mt-4 text-primary font-medium"
          onClick={() => all(text(supplier.supplierCode, ""))}
        >
          View All Invoices
        </button>
      </div>
      <div>
        Invoice: {text(selected.invoiceNumber)}
        <p className="text-grid text-secondary mb-4">
          Invoice Date · {date(text(selected.invoiceDate))}　 RFQ Number ·{" "}
          {text(data?.rfqNumber ?? object(data?.rfqDetails).rfqNumber)}
        </p>
        {error ? (
          <p role="alert">{error}</p>
        ) : data ? (
          <Lines data={data} compact />
        ) : id ? (
          "Loading invoice…"
        ) : (
          "No invoice details."
        )}
        {id && (
          <div className={r.actions + " mt-5"}>
            <button className={primary} onClick={() => open(id)}>
              <ArrowUpFromLine /> View Full Purchase Details
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
export function History({ user, rows, all, open }: Props) {
  const [expanded, change] = useState<string | null>(null);
  return (
    <div className={s.history}>
      <div className={s.vendor}>
        <span />
        <span>Supplier</span>
        <span>Total Invoices</span>
        <span>Total Purchase Value</span>
        <span>Recent Invoice Date</span>
      </div>
      {rows.map((v, i) => {
        const code = text(v.supplierCode),
          active = expanded === null ? i === 0 : expanded === code;
        return (
          <section key={code}>
            <button
              className={s.vendor}
              aria-expanded={active}
              onClick={() => change(active ? "" : code)}
            >
              {active ? <ChevronDown /> : <ChevronUp />}
              <span>
                {text(v.supplierName)}
                <small>{code}</small>
              </span>
              <span data-label="Invoices">{text(v.totalInvoices)}</span>
              <span data-label="Purchase">{money(v.totalPurchaseValue)}</span>
              <span data-label="Latest invoice">
                {date(text(v.recentInvoiceDate))}
              </span>
            </button>
            {active && <Panel user={user} supplier={v} all={all} open={open} />}
          </section>
        );
      })}
    </div>
  );
}
export function AllInvoices({
  rows,
  open,
  offset,
}: {
  rows: Data[];
  open: Props["open"];
  offset: number;
}) {
  return (
    <Grid
      layout="invoices"
      labels={[
        "S no.",
        "Invoice Number",
        "Invoice Date",
        "Tag",
        "Total Purchase Value",
        "Action",
      ]}
      rows={rows.map((v, i) => {
        const id = text(v.invoiceId);
        return [
          offset + i + 1,
          text(v.invoiceNumber),
          date(text(v.invoiceDate)),
          text(v.tag ?? v.grnNumber ?? v.invoiceNumber),
          money(v.purchaseValue),
          <div className={s.group} key={id}>
            <Invoice id={id} view={false} />
            <button className={button} onClick={() => open(id)}>
              Open
            </button>
          </div>,
        ];
      })}
    />
  );
}
