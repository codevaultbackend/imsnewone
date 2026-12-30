import { useState, useRef } from "react";
import { ChevronRight, Trash2 } from "lucide-react";
import { button, input, primary, panel } from "../inventory/styles";
import { protectedRequest } from "../auth/session";
import { ApiError } from "@/lib/ims-http";
import { type Preview, receipt, object, localDate } from "./api";
import { message, unwrap, type Detail } from "../rfq/model";
import { Grid } from "./common";
import s from "./purchase.module.css";
import r from "../rfq/rfq.module.css";
export default function Receive({
  data,
  rfq,
  done,
  back,
}: {
  data: Preview;
  rfq: Detail;
  done: () => void;
  back: () => void;
}) {
  const [busy, lock] = useState(false),
    [error, fail] = useState(""),
    [removed, remove] = useState<number[]>([]),
    [qty, set] = useState<Record<number, string>>({}),
    [accepted, accept] = useState<Record<number, string>>({});
  const [pricing, changePrice] = useState<Record<string, string>>({});
  const [conflict, block] = useState(false);
  const request = useRef(""),
    sending = useRef(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current || conflict) return;
    sending.current = true;
    lock(true);
    fail("");
    try {
      const f = new FormData(e.currentTarget),
        file = f.get("invoice");
      if (
        !(file instanceof File) ||
        !file.size ||
        !["application/pdf", "image/jpeg", "image/png"].includes(file.type)
      )
        throw Error("Choose a PDF, PNG or JPEG invoice.");
      request.current ||= crypto.randomUUID();
      const body = new FormData();
      body.append("data", JSON.stringify(receipt(data, f, request.current)));
      body.append("invoice", file);
      const response = object(
        unwrap(
          await protectedRequest("/api/grn", { method: "POST", data: body }),
        ),
      );
      if (
        response.approvalStatus !== "pending" ||
        response.inventoryPosted === true ||
        Number(response.inventoryEntriesCreated ?? 0) !== 0
      )
        throw Error("Unexpected result. Check GRNs before resubmitting.");
      done();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) block(true);
      fail(
        e instanceof ApiError && e.status === 409
          ? e.message + " Return to the RFQ list and reload the preview."
          : message(e),
      );
    } finally {
      sending.current = false;
      lock(false);
    }
  }
  return (
    <form
      className={s.stack}
      onSubmit={submit}
      onChange={() => {
        if (!conflict) fail("");
        request.current = "";
      }}
    >
      <h1 className={r.title}>GRN related to: {data.rfqNumber}</h1>
      <fieldset disabled={busy} className={s.stack}>
        <section className={panel}>
          <div className={r.bar}>
            <h2 className={r.title}>Supplier Details</h2>
            <span className={s.badge}>From approved RFQ</span>
          </div>
          <div className={s.fields}>
            {[
              ["Company Name", rfq.supplierName],
              ["Billing Address", rfq.billingAddress],
              ["GST Number", rfq.supplierGstin],
              ["RFQ Number*", rfq.rfqNumber],
            ].map(([k, v]) => (
              <label key={k}>
                {k}
                <input className={input} readOnly value={v || "—"} />
              </label>
            ))}
            <label>
              Invoice No.*
              <input
                required
                name="invoiceNumber"
                maxLength={150}
                className={input}
                placeholder="Type here"
              />
            </label>
            <label>
              Receiving Date*
              <input
                className={input}
                required
                type="date"
                defaultValue={localDate()}
                name="receivingDate"
              />
            </label>
            <label>
              Phone Number
              <input
                className={input}
                readOnly
                value={
                  rfq.remarks
                    ?.split(" · ")
                    .find((v) => /^\+?[\d -]{7,}$/.test(v)) ?? "—"
                }
              />
            </label>
            <label>
              Upload Invoice*
              <input
                className={input}
                required
                name="invoice"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
              />
            </label>
          </div>
        </section>
        <Grid
          layout="receive"
          labels={[
            "S No.",
            "Item Descriptions",
            "Unit",
            "Ordered Qty.",
            "Received Qty.",
            "Accepted Qty.",
            "Rejected Qty.",
            "Purchase Price",
            "GST %",
            "Action",
          ]}
          rows={data.items.flatMap((x, i) => {
            if (removed.includes(i) || !x.availableQuantity) return [];
            const num = (
              key: string,
              title: string,
              extra: React.InputHTMLAttributes<HTMLInputElement> = {},
            ) => (
              <input
                className={input}
                aria-label={title + " " + (i + 1)}
                name={key + i}
                inputMode="decimal"
                placeholder="0"
                {...(key === "price" || key === "gst"
                  ? {
                      value: pricing[key + i] ?? "",
                      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                        changePrice({ ...pricing, [key + i]: e.target.value }),
                    }
                  : {})}
                {...extra}
              />
            );
            return [
              [
                i + 1,
                <div key={x.rfqItemId}>
                  {x.materialDescription}
                  <small>
                    {x.itemCode} · Available {x.availableQuantity}
                  </small>
                  <input
                    aria-label={"Category " + (i + 1)}
                    name={"category" + i}
                    className={input}
                    value={pricing["category" + i] ?? x.family ?? ""}
                    onChange={(e) =>
                      changePrice({
                        ...pricing,
                        ["category" + i]: e.target.value,
                      })
                    }
                    placeholder="Category *"
                  />
                </div>,
                x.uom,
                x.requiredQuantity,
                num("received", "Received", {
                  value: qty[i] ?? "",
                  onChange: (e) => set({ ...qty, [i]: e.target.value }),
                }),
                num("accepted", "Accepted", {
                  value: accepted[i] ?? "",
                  placeholder: qty[i] || "0",
                  onChange: (e) => accept({ ...accepted, [i]: e.target.value }),
                }),
                Number(
                  (
                    Number(qty[i] || 0) - Number(accepted[i] || qty[i] || 0)
                  ).toFixed(3),
                ) || 0,
                num("price", "Unit price"),
                num("gst", "GST"),
                <button
                  key="remove"
                  type="button"
                  aria-label={"Remove line " + (i + 1)}
                  onClick={() => {
                    if (!conflict) fail("");
                    request.current = "";
                    remove([...removed, i]);
                  }}
                >
                  <Trash2 />
                </button>,
              ],
            ];
          })}
        />
        {removed.length > 0 && (
          <button
            type="button"
            className={button}
            onClick={() => {
              if (!conflict) fail("");
              request.current = "";
              remove([]);
            }}
          >
            Restore removed lines
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <div className={r.bar}>
          <button type="button" className={button} onClick={back}>
            Back
          </button>
          <p className="text-grid text-secondary">
            Blank accepted quantity uses received quantity. Only accepted units
            are submitted.
          </p>
          <button disabled={conflict} className={primary}>
            {busy ? "Submitting…" : "Send for Approval"}
            <ChevronRight />
          </button>
        </div>
      </fieldset>
    </form>
  );
}
