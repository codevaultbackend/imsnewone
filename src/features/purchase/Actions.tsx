import { useState, useRef } from "react";
import Dialog from "@/components/workspace/Dialog";
import { ApiError } from "@/lib/ims-http";
import { protectedRequest } from "../auth/session";
import { input, primary } from "../inventory/styles";
import {
  type Data,
  arr,
  conversion,
  object,
  uuid,
  localDate,
  text,
} from "./api";
import { message, unwrap } from "../rfq/model";
import s from "./purchase.module.css";
function editPayload(data: Data, f: FormData) {
  const items = arr(data.items);
  let changed = false;
  const lines = items.map((x, i) => {
    const quantity = Number(f.get("qty" + i)),
      materialDescription = String(f.get("description" + i) ?? "").trim();
    if (!Number.isFinite(quantity) || quantity <= 0 || !materialDescription)
      throw Error("Check the material and quantity.");
    if (
      x.quantity !== quantity ||
      x.materialDescription !== materialDescription
    )
      changed = true;
    return { ...x, materialDescription, quantity };
  });
  return {
    requiredBy: f.get("requiredBy"),
    paymentTerms: f.get("paymentTerms"),
    remarks: f.get("remarks"),
    ...(changed ? { items: lines } : {}),
  };
}
export default function Actions({
  data,
  id,
  edit,
  close,
  done,
}: {
  data: Data;
  id: string;
  edit: boolean;
  close: () => void;
  done: (notice: string) => void;
}) {
  const [error, fail] = useState(""),
    [busy, lock] = useState(false),
    sending = useRef(false);
  const gst = data.supplierGstin || object(data.rfqDetails).supplierGstin;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    lock(true);
    fail("");
    try {
      const f = new FormData(e.currentTarget);
      const body = edit
        ? editPayload(data, f)
        : conversion(
            data,
            String(f.get("invoiceDate")),
            String(f.get("supplierCode") ?? ""),
          );
      const response = await protectedRequest(
        edit
          ? "/api/rfq/" + uuid(id)
          : "/api/grn/" + uuid(id) + "/convert-purchase",
        { method: edit ? "PUT" : "PATCH", data: body },
      );
      const result = object(unwrap(response));
      if (edit && object(response).success !== true && result.id !== id)
        throw Error("Update unconfirmed. Refresh the RFQ.");
      if (
        !edit &&
        (result.purchaseStatus !== "converted" ||
          Number(
            result.inventoryEntriesCreated ??
              object(response).inventoryEntriesCreated ??
              0,
          ) !== 0)
      )
        throw Error(
          "Unexpected conversion result. Refresh the list before continuing.",
        );
      done(
        edit
          ? "RFQ updated."
          : "Purchase created. Open Purchase to see updated history.",
      );
    } catch (e) {
      if (e instanceof ApiError && e.status === 409)
        done(e.message + " Listing refreshed.");
      else fail(message(e));
    } finally {
      sending.current = false;
      lock(false);
    }
  }
  return (
    <Dialog
      title={edit ? "Edit pending RFQ" : "Convert to Purchase"}
      close={() => {
        if (!busy) close();
      }}
    >
      <form onSubmit={submit} className={s.stack}>
        {edit ? (
          <>
            <label>
              Required by
              <input
                required
                type="date"
                name="requiredBy"
                className={input}
                min={text(data.rfqDate, "")}
                defaultValue={text(data.requiredBy, "")}
              />
            </label>
            <label>
              Payment terms
              <input
                className={input}
                name="paymentTerms"
                maxLength={255}
                defaultValue={text(data.paymentTerms, "")}
              />
            </label>
            <label>
              Remarks
              <textarea
                className={input}
                name="remarks"
                defaultValue={text(data.remarks, "")}
              />
            </label>
            {arr(data.items).map((x, i) => (
              <fieldset className="grid gap-2" key={text(x.itemId)}>
                <legend>{text(x.itemCode)}</legend>
                <label>
                  Material description
                  <input
                    className={input}
                    name={"description" + i}
                    required
                    defaultValue={text(x.materialDescription, "")}
                  />
                </label>
                <label>
                  Quantity ({text(x.uom)})
                  <input
                    className={input}
                    name={"qty" + i}
                    type="number"
                    min="0.001"
                    step="0.001"
                    required
                    defaultValue={text(x.quantity, "")}
                  />
                </label>
              </fieldset>
            ))}
          </>
        ) : (
          <>
            <p>
              {text(data.supplierName ?? object(data.rfqDetails).supplierName)}{" "}
              · {text(data.invoiceNumber)}
            </p>
            <label>
              Invoice Date
              <input
                required
                name="invoiceDate"
                className={input}
                type="date"
                max={localDate()}
              />
            </label>
            {!gst && (
              <label>
                Existing supplier code
                <input
                  required
                  className={input}
                  name="supplierCode"
                  defaultValue={text(data.supplierCode, "")}
                  placeholder="VND-001"
                />
              </label>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className={primary} disabled={busy}>
          {busy ? "Submitting…" : edit ? "Save changes" : "Confirm conversion"}
        </button>
      </form>
    </Dialog>
  );
}
