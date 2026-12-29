"use client";
import { useEffect, useState, useRef } from "react";
import { z } from "zod";
import type { IMSUser } from "../auth/contracts";
import { protectedRequest } from "../auth/session";
import { employeeMenu, companyName } from "../workspace/userMenu";
import Shell from "@/components/workspace/Shell";
import { input, button, primary, panel } from "./styles";
import {
  recordSchema as base,
  full,
  inScope,
  unwrap,
  message,
  type Detail,
} from "../rfq/model";
const text = z.string().trim().min(1);
const mandatory = ["grnNumber", "invoiceNumber", "receivingDate"];
function label(k: string) {
  return k
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (v) => v.toUpperCase())
    .replace("Rfq", "RFQ")
    .replace("Grn", "GRN")
    .replace("Gstin", "GSTIN")
    .replace("Uom", "UOM");
}
export default function Procurement({
  user,
  initial,
  onBack,
}: {
  user: IMSUser;
  initial?: Detail;
  onBack?: () => void;
}) {
  const current = "grn";
  const [records, list] = useState<z.infer<typeof base>[]>(),
    [detail, show] = useState<Detail | undefined>(initial),
    [query, search] = useState(""),
    [error, fail] = useState(""),
    [notice, say] = useState(""),
    [busy, lock] = useState(false),
    [version, reload] = useState(0);
  const request = useRef(""),
    sending = useRef(false);
  useEffect(() => {
    const c = new AbortController();
    protectedRequest("/api/rfq/", { signal: c.signal })
      .then((raw) =>
        z
          .array(base)
          .parse(unwrap(unwrap(raw)))
          .filter((x) => inScope(x, user)),
      )
      .then((rows) => {
        if (!c.signal.aborted) list(rows);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(message(e));
      });
    return () => c.abort();
  }, [user, version]);
  function reset() {
    onBack?.();
    show(undefined);
    fail("");

    request.current = "";
  }
  async function open(id: string) {
    lock(true);
    fail("");
    say("");
    try {
      const r = full.parse(
        unwrap(unwrap(await protectedRequest("/api/rfq/" + id))),
      );
      if (r.id !== id || !inScope(r, user)) throw Error("RFQ scope mismatch.");
      if (r.approvalStatus !== "approved" || r.status === "completed")
        throw Error("Select an approved, open RFQ.");
      show(r);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true;
    lock(true);
    fail("");
    say("");
    try {
      const f = new FormData(e.currentTarget),
        get = (k: string) => String(f.get(k) ?? "").trim();
      if (!detail) return;
      const file = f.get("invoice");
      if (
        !(file instanceof File) ||
        !file.size ||
        file.size > 10485760 ||
        !["application/pdf", "image/jpeg", "image/png"].includes(file.type)
      )
        throw Error("Choose a PDF, JPG or PNG invoice up to 10 MB.");
      const items = detail.items.flatMap((v, i) => {
        const qty = Number(get("receive" + i));
        if (!qty) return [];
        if (
          qty < 0 ||
          qty > Number((v.quantity - v.receivedQuantity).toFixed(3))
        )
          throw Error("Check receiving quantities.");
        return [{ ...v, receivedQuantity: qty }];
      });
      if (!items.length)
        throw Error("Enter a quantity for at least one material.");
      request.current ||= crypto.randomUUID();
      const data = new FormData();
      for (const k of ["grnNumber", "invoiceNumber", "receivingDate"])
        data.set(k, text.parse(get(k)));
      data.set("rfqId", detail.id);
      data.set("rfqNumber", detail.rfqNumber);
      data.set("requestId", request.current);
      data.set("items", JSON.stringify(items));
      data.set(process.env.NEXT_PUBLIC_GRN_UPLOAD_FIELD || "invoice", file);
      const raw = await protectedRequest("/api/grn/", { method: "POST", data });
      const response = unwrap(unwrap(raw));
      if (
        !z.object({ success: z.literal(true) }).safeParse(raw).success &&
        !z.object({ id: z.uuid() }).safeParse(response).success
      )
        throw Error(
          "Submission unconfirmed. Check the server before resubmitting.",
        );
      show(undefined);
      request.current = "";
      say("Receipt submitted for approval.");
      reload((v) => v + 1);
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
      sending.current = false;
    }
  }
  const rows = records?.filter(
    (r) =>
      r.approvalStatus === "approved" &&
      r.status !== "completed" &&
      [r.rfqNumber, r.supplierName]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <Shell
      user={user}
      title={current.toUpperCase()}
      items={employeeMenu(user, current)}
      company={companyName(user)}
      search={{ query, onQuery: search, placeholder: "Search RFQs" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-page font-medium">Goods receipt </h1>
      </div>
      {notice && (
        <p role="status">
          {notice}{" "}
          {onBack && (
            <button className={button} onClick={onBack}>
              Back to RFQs
            </button>
          )}
        </p>
      )}
      {!detail ? (
        <section className={panel}>
          {<h2 className="mb-4 text-h3">Select an approved RFQ</h2>}
          {!rows
            ? !error && "Loading RFQs…"
            : !rows.length
              ? "No matching RFQs."
              : rows.map((r) => (
                  <button
                    key={r.id}
                    disabled={busy}
                    className="grid w-full gap-2 border-b border-stroke py-5 text-left hover:bg-off-white sm:grid-cols-4"
                    onClick={() => open(r.id)}
                  >
                    <b className="text-primary">{r.rfqNumber}</b>
                    <span>{r.supplierName || "Unassigned supplier"}</span>
                    <span>{r.approvalStatus}</span>
                    <span>{r.status.replaceAll("_", " ")}</span>
                  </button>
                ))}
          <button
            className={button + " mt-4"}
            disabled={busy}
            onClick={() => {
              list(undefined);
              fail("");
              reload((v) => v + 1);
            }}
          >
            Refresh
          </button>
        </section>
      ) : (
        <form
          onSubmit={submit}
          className="grid gap-5"
          onChange={() => {
            request.current = "";
          }}
        >
          {detail && (
            <section className={panel}>
              <h2 className="text-h3">
                {detail.rfqNumber} · {detail.approvalStatus}
              </h2>
              <p>
                {detail.supplierName} · {detail.deliveryAddress} ·{" "}
                {detail.requiredBy}
              </p>
              {detail.items.map((r, i) => {
                const left = Number(
                  (r.quantity - r.receivedQuantity).toFixed(3),
                );
                return (
                  <label
                    key={r.itemId}
                    className="mt-4 grid items-center gap-3 border-t border-stroke pt-4 sm:grid-cols-3"
                  >
                    <span>
                      {r.itemCode} · {r.materialDescription}
                    </span>
                    <span>
                      {left} of {r.quantity} {r.uom} outstanding
                    </span>
                    {
                      <input
                        className={input}
                        name={"receive" + i}
                        type="number"
                        min={0}
                        max={left}
                        step=".001"
                        placeholder="Received now"
                        disabled={!left}
                      />
                    }
                  </label>
                );
              })}
            </section>
          )}
          {
            <fieldset
              disabled={busy}
              className={panel + " grid gap-5 sm:grid-cols-2"}
            >
              {mandatory.map((k) => (
                <label className="grid gap-2" key={k}>
                  {label(k)}
                  {mandatory.includes(k) ? " *" : ""}
                  <input
                    className={input}
                    name={k}
                    type={
                      ["rfqDate", "requiredBy", "receivingDate"].includes(k)
                        ? "date"
                        : "text"
                    }
                    required={mandatory.includes(k)}
                    maxLength={
                      k === "supplierGstin"
                        ? 15
                        : ["department", "invoiceNumber"].includes(k)
                          ? 150
                          : [
                                "rfqNumber",
                                "referenceNumber",
                                "grnNumber",
                              ].includes(k)
                            ? 100
                            : 255
                    }
                    defaultValue={
                      k === "companyName" ? (user.company_name ?? "") : ""
                    }
                  />
                </label>
              ))}
              {
                <label>
                  Invoice *
                  <input
                    type="file"
                    name="invoice"
                    required
                    accept=".pdf,.jpg,.jpeg,.png"
                    className={input}
                  />
                </label>
              }
            </fieldset>
          }
          <div className="flex justify-between">
            <button
              type="button"
              className={button}
              disabled={busy}
              onClick={reset}
            >
              Back
            </button>
            {
              <button className={primary} disabled={busy}>
                {busy ? "Submitting…" : "Submit GRN"}
              </button>
            }
          </div>
        </form>
      )}
      {error && (
        <p className="text-danger" role="alert">
          {error}
        </p>
      )}
    </Shell>
  );
}
