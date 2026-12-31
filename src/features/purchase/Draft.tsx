import { ArrowLeft, Download } from "lucide-react";
import { button, input, primary, panel } from "../inventory/styles";
import { download, text, type Data } from "./api";
import r from "../rfq/rfq.module.css";

export default function Draft({
  kind,
  rows,
  back,
}: {
  kind: "supplier" | "return";
  rows: Data[];
  back: () => void;
}) {
  const returning = kind === "return";
  const fields = returning
    ? ["Supplier", "Invoice number", "Item code", "Quantity", "Unit", "Reason"]
    : [
        "Company name",
        "Billing address",
        "Email",
        "Contact person",
        "Phone",
        "GST number",
        "PO number",
      ];
  return (
    <>
      <div className={r.bar}>
        <h1 className={r.title}>
          {returning ? "Purchase Return" : "Add Supplier"}
        </h1>
        <button className={button} onClick={back}>
          <ArrowLeft />
          Purchase History
        </button>
      </div>
      <form
        className={
          panel + " grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
        }
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          download(
            new Blob([JSON.stringify({ draft: true, kind, values }, null, 2)], {
              type: "application/json",
            }),
            kind + "-draft.json",
          );
        }}
      >
        <h2 className="col-span-full font-medium text-field">
          {returning ? "Return details" : "Supplier details"}
        </h2>
        {fields.map((label) => (
          <label key={label}>
            {label}
            <input
              required={returning || label === "Company name"}
              className={input + " mt-2"}
              name={label}
              list={label === "Supplier" ? "vendors" : undefined}
              type={
                label === "Quantity"
                  ? "number"
                  : label === "Email"
                    ? "email"
                    : "text"
              }
              min={label === "Quantity" ? "0.001" : undefined}
              step={label === "Quantity" ? "0.001" : undefined}
              maxLength={500}
              placeholder="Type here"
            />
          </label>
        ))}
        <datalist id="vendors">
          {rows.map((row, i) => (
            <option key={i} value={text(row.supplierName, "")} />
          ))}
        </datalist>
        <div className={r.bar + " col-span-full"}>
          <p className="text-secondary text-grid">
            Draft only. Downloading keeps the record on your device. Inventory
            and supplier records stay unchanged.
          </p>
          <button className={primary}>
            <Download />
            Download draft
          </button>
        </div>
      </form>
    </>
  );
}
