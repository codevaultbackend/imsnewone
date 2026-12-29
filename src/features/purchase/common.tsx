import { useState, useEffect, type ReactNode } from "react";
import { Download } from "lucide-react";
import { button } from "../inventory/styles";
import {
  type Data,
  invoiceFile,
  download,
  text,
  arr,
  money,
  object,
} from "./api";
import { message, date } from "../rfq/model";
import Dialog from "@/components/workspace/Dialog";
import s from "./purchase.module.css";
export function Grid({
  labels,
  rows,
  layout,
}: {
  labels: string[];
  rows: ReactNode[][];
  layout: string;
}) {
  return (
    <div className={s.grid} data-layout={layout}>
      <div className={s.head}>
        {labels.map((x) => (
          <span key={x}>{x}</span>
        ))}
      </div>
      {rows.map((row, i) => (
        <div className={s.line} key={layout === "receive" ? String(row[0]) : i}>
          {row.map((x, j) => (
            <div key={labels[j]} data-label={labels[j]}>
              {x}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
export function Invoice({
  id,
  view = true,
  save = true,
}: {
  id: string;
  view?: boolean;
  save?: boolean;
}) {
  const [url, set] = useState(""),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function open(dl = false) {
    lock(true);
    fail("");
    try {
      const blob = await invoiceFile(id);
      if (dl) download(blob, "invoice-" + id + "." + blob.type.split("/")[1]);
      else set(URL.createObjectURL(blob));
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <div className={s.group}>
      {view && (
        <button className={button} disabled={busy} onClick={() => open()}>
          View Invoice
        </button>
      )}
      {save && (
        <button
          className={button}
          disabled={busy}
          aria-label="Download invoice"
          onClick={() => open(true)}
        >
          <Download />
        </button>
      )}
      {url && (
        <Dialog title="Invoice" close={() => set("")}>
          <iframe
            title="Original invoice"
            className="w-full h-[65vh]"
            src={url}
          />
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="text-primary"
          >
            Open in new tab
          </a>
        </Dialog>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
export function Lines({
  data,
  compact = false,
}: {
  data: Data;
  compact?: boolean;
}) {
  const items = arr(data.items ?? data.invoiceItems ?? data.products);
  const labels = [
    "#",
    "Category",
    "Item",
    "Product Code/Model no.",
    "HSN Code",
    "Qty.",
    "Value",
  ];
  if (!compact) labels.splice(6, 0, "Unit price", "GST %", "Taxable", "GST");
  return items.length ? (
    <Grid
      layout={compact ? "small" : "full"}
      labels={labels}
      rows={items.map((v, i) => {
        const fields = [
          String(i + 1),
          text(v.category ?? v.family),
          text(v.productName ?? v.materialDescription ?? v.itemName),
          text(v.productCode ?? v.itemCode),
          text(v.hsnCode),
          text(v.quantity) + " " + text(v.uom, ""),
          money(v.totalAmount ?? v.value),
        ];
        if (!compact)
          fields.splice(
            6,
            0,
            money(v.unitPrice),
            text(v.gstPercent),
            money(v.taxableAmount),
            money(v.gstAmount),
          );
        return fields;
      })}
    />
  ) : (
    <p>No line items returned.</p>
  );
}
export function Details({ d }: { d: Data }) {
  const rfq = object(d.rfqDetails),
    totals = object(d.totals);
  const fields = {
    Supplier: d.supplierName ?? rfq.supplierName,
    GSTIN: d.supplierGstin ?? rfq.supplierGstin,
    Invoice: d.invoiceNumber,
    "Invoice date": date(text(d.invoiceDate)),
    Received: date(text(d.receivingDate)),
    RFQ: d.rfqNumber ?? rfq.rfqNumber,
    GRN: d.grnNumber,
    Approval: d.approvalStatus,
    "Rejection reason": d.rejectionReason,
    "Inventory posted":
      typeof d.inventoryPosted === "boolean"
        ? d.inventoryPosted
          ? "Yes"
          : "No"
        : undefined,
    Purchase: d.purchaseStatus,
    Taxable: money(d.totalTaxableAmount ?? totals.totalTaxableAmount),
    GST: money(d.totalGstAmount ?? totals.totalGstAmount),
    Total: money(
      d.grandTotal ??
        d.purchaseValue ??
        d.totalPurchaseValue ??
        totals.grandTotal,
    ),
  };
  return (
    <>
      <dl className={s.facts}>
        {Object.entries(fields).map(([k, v]) =>
          text(v) === "—" ? null : (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{text(v)}</dd>
            </div>
          ),
        )}
      </dl>
      <Lines data={d} />
    </>
  );
}
