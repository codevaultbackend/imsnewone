"use client";
import { useRef, useState } from "react";
import { ArrowLeft, Plus, Check, X, Building2, Trash2 } from "lucide-react";
import { createProduct, productPath } from "./products";
import { button, input, primary } from "./styles";
import { groups } from "./ProductForm";
const fields = [
  ...groups
    .flatMap((g) => g.fields)
    .filter(([k]) => !["brand", "product_image", "hsn_code"].includes(k)),
  ["brand", "Brand"],
  ["hsn_code", "HSN Code"],
  ["quantity", "Quantity"],
  ["uom", "Unit"],
  ["product_image", "Product image"],
];
export default function Multi({
  close,
  saved,
}: {
  close: () => void;
  saved: () => void;
}) {
  const [rows, set] = useState([1]),
    counter = useRef(1),
    sending = useRef(false),
    [busy, lock] = useState(false),
    [message, say] = useState(""),
    [done, mark] = useState<number[]>([]);
  const enabled = Boolean(productPath("create", null));
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || sending.current) return;
    const data = new FormData(e.currentTarget);
    const jobs = rows
      .filter((id) => !done.includes(id))
      .map((id) => {
        const body = new FormData();
        for (const [key] of fields) {
          const v = data.get(id + "-" + key);
          if (v !== null) body.set(key, v);
        }
        return { id, body };
      });
    const codes = rows.map((id) =>
      String(data.get(id + "-product_code") || "")
        .trim()
        .toLowerCase(),
    );
    if (new Set(codes).size !== codes.length)
      return say("Use a different product code on each row.");
    for (const { id, body } of jobs) {
      const f = body.get("product_image");
      if (
        f instanceof File &&
        f.size &&
        (f.size > 5242880 ||
          !["image/png", "image/jpeg", "image/webp"].includes(f.type))
      )
        return say("Row " + id + " needs a PNG, JPG or WebP up to 5 MB.");
    }
    sending.current = true;
    lock(true);
    say("");
    let current = 0;
    try {
      for (const job of jobs) {
        current = job.id;
        await createProduct(job.body);
        mark((prev) => [...prev, job.id]);
      }
      saved();
    } catch (err) {
      say(
        "Row " +
          current +
          " — " +
          (err instanceof Error ? err.message : "Save failed.") +
          " Check inventory before retrying. Saved rows will be skipped.",
      );
    } finally {
      sending.current = false;
      lock(false);
    }
  }
  return (
    <form onSubmit={submit} className="grid min-w-0 grid-cols-1 gap-section">
      <h1 className="flex gap-4 items-center text-page font-medium">
        <span className="rounded-control bg-off-white p-4">
          <Building2 />
        </span>
        Add new Item
      </h1>
      <div className="min-w-0 overflow-x-auto">
        {rows.map((id, i) => (
          <fieldset
            key={id}
            disabled={busy}
            className="grid grid-cols-1 gap-4 border-b border-stroke py-5 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:min-w-max xl:gap-[1.1vw]"
          >
            <div className="flex items-center gap-3 font-medium xl:flex-col xl:items-start xl:justify-between">
              <span>S No.</span>
              <span className="text-secondary">{i + 1}</span>
              {done.includes(id) && <span className="text-success">Saved</span>}
            </div>
            {fields.map(([key, label]) => {
              const file = key === "product_image",
                qty = key === "quantity",
                required = [
                  "product_name",
                  "product_code",
                  "category",
                  "quantity",
                  "uom",
                ].includes(key);
              return (
                <label
                  key={key}
                  className="grid min-w-0 gap-2 text-field xl:w-max"
                >
                  <span>
                    {label}
                    {required && <span className="text-danger"> *</span>}
                  </span>
                  <input
                    className={
                      input +
                      " xl:w-full xl:min-w-[clamp(130px,7.3vw,160px)] xl:max-w-[18vw] disabled:opacity-60"
                    }
                    size={key === "product_code" ? 26 : 12}
                    placeholder={file ? undefined : "Type here"}
                    name={id + "-" + key}
                    required={required}
                    readOnly={done.includes(id)}
                    disabled={file && done.includes(id)}
                    type={file ? "file" : qty ? "number" : "text"}
                    min={qty ? "0.001" : undefined}
                    step={qty ? "0.001" : undefined}
                    maxLength={
                      key === "hsn_code"
                        ? 8
                        : key === "item_description"
                          ? 4000
                          : 255
                    }
                    pattern={
                      file || qty
                        ? undefined
                        : key === "hsn_code"
                          ? "[0-9]{4,8}"
                          : ".*\\S.*"
                    }
                    accept={
                      file ? "image/png,image/jpeg,image/webp" : undefined
                    }
                  />
                </label>
              );
            })}
            <button
              className={button + " self-end"}
              aria-label={"Remove row " + (i + 1)}
              disabled={rows.length === 1 || done.includes(id)}
              type="button"
              onClick={() => set(rows.filter((n) => n !== id))}
            >
              <Trash2 />
            </button>
          </fieldset>
        ))}
      </div>
      <button
        type="button"
        disabled={busy}
        className={primary + " justify-self-start"}
        onClick={() => set([...rows, ++counter.current])}
      >
        <Plus />
        Add New Row
      </button>
      {!enabled && (
        <p role="status" className="text-secondary">
          Preview only. Configure NEXT_PUBLIC_PRODUCT_CREATE to save products.
        </p>
      )}
      {message && (
        <p role="alert" className="text-danger">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-3 justify-between pt-5">
        <button
          type="button"
          disabled={busy}
          onClick={done.length ? saved : close}
          className={button}
        >
          <ArrowLeft />
          Inventory
        </button>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={done.length ? saved : close}
            className={button}
          >
            <X />
            Cancel
          </button>
          <button
            className={primary}
            disabled={!enabled || busy || rows.length === done.length}
          >
            <Check />
            {busy ? "Saving…" : "Save Products"}
          </button>
        </div>
      </div>
    </form>
  );
}
