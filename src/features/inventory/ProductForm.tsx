"use client";
import { useState, useEffect } from "react";
import { save, productPath } from "./products";
import Image from "next/image";
import { ArrowLeft, Building2, Check, X } from "lucide-react";
import { input, button, primary, panel } from "./styles";
import { categories, value, type InventoryData, type Item } from "./api";
export const groups = [
  {
    title: "Basic Information",
    fields: [
      ["category", "Category"],
      ["sub_category", "Sub Category"],
      ["product_name", "Product Name"],
      ["product_code", "Product Code/Model Number"],
      ["brand", "Brand"],
      ["product_image", "Product Image"],
      ["hsn_code", "HSN Code"],
    ],
  },
  {
    title: "Technical Specifications",
    fields: [
      ["material_grade", "Material/Grade"],
      ["color", "Color"],
      ["insulation_sheath", "Insulation/Sheath"],
      ["type", "Type"],
      ["conductor", "Conductor"],
      ["core_pair", "Core/Pair"],
      ["size", "Size(Sq.mm)"],
      ["voltage_grade", "Voltage Grade"],
      ["standard_is", "Standard/IS"],
      ["typical_packing_length", "Typical Packing/Length"],
    ],
  },
  {
    title: "Usage & Identification",
    fields: [
      ["usage", "Usage"],
      ["typical_application", "Typical Application"],
      ["item_description", "Item Description"],
    ],
  },
];
const choices = new Set([
  "category",
  "sub_category",
  "material_grade",
  "color",
  "insulation_sheath",
  "type",
  "conductor",
  "core_pair",
  "standard_is",
  "usage",
]);
function Preview({ file }: { file: File }) {
  const [url] = useState(() => URL.createObjectURL(file));
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <Image
      src={url}
      alt="Selected product"
      unoptimized
      width={72}
      height={72}
      className="size-18 object-contain"
    />
  );
}
export default function ProductForm({
  item,
  data,
  close,
  saved,
}: {
  saved: () => void;
  item: Item | null;
  data?: InventoryData;
  close: () => void;
}) {
  const [file, pick] = useState<File>(),
    [error, fail] = useState(""),
    [category, choose] = useState(item ? value(item, "category") : "");
  const [busy, lock] = useState(false),
    action = item ? "update" : "create",
    enabled = !!productPath(action, item);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!enabled || busy) return;
    lock(true);
    fail("");
    try {
      await save(action, item, e.currentTarget);
      saved();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not save product.");
    } finally {
      lock(false);
    }
  }
  function control(key: string) {
    const initial = item ? value(item, key) : "";
    if (key === "item_description")
      return (
        <textarea
          className={input + " h-[clamp(96px,6.1vw,132px)]! py-3"}
          name={key}
          maxLength={4000}
          defaultValue={initial}
          placeholder="Enter Here"
        />
      );
    if (key === "product_image")
      return (
        <>
          <input
            className={
              input +
              " truncate p-1! text-secondary file:mr-3 file:h-full file:rounded-md file:border file:border-stroke file:bg-off-white file:px-3 file:text-grid file:text-ink"
            }
            name={key}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (
                f &&
                (!["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
                  f.size > 5242880)
              ) {
                fail("Use a PNG, JPEG or WebP up to 5 MB.");
                e.target.value = "";
                pick(undefined);
              } else {
                fail("");
                pick(f);
              }
            }}
          />
          {file && <Preview key={file.name + file.lastModified} file={file} />}
          {error && (
            <span role="alert" className="text-danger">
              {error}
            </span>
          )}
        </>
      );
    if (choices.has(key)) {
      const sub = key === "sub_category";
      const options =
        key === "category"
          ? categories(data)
          : (data?.items ?? [])
              .filter((r) => !sub || value(r, "category") === category)
              .map((r) => value(r, key));
      const selected =
        sub && category !== (item ? value(item, "category") : "")
          ? ""
          : initial;
      const values = [...new Set([selected, ...options].filter(Boolean))];
      if (values.length)
        return (
          <select
            required={key === "category"}
            key={sub ? category : key}
            className={input + " h-control! text-control!"}
            name={key}
            defaultValue={selected}
            onChange={
              key === "category" ? (e) => choose(e.target.value) : undefined
            }
          >
            <option value="">Select</option>
            {values.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        );
    }
    return (
      <input
        key={key === "sub_category" ? category : key}
        name={key}
        className={input}
        maxLength={
          key === "hsn_code"
            ? 8
            : key === "product_name"
              ? 255
              : [
                    "quantity",
                    "uom",
                    "color",
                    "core_pair",
                    "size",
                    "voltage_grade",
                  ].includes(key)
                ? key === "uom"
                  ? 50
                  : 100
                : 150
        }
        pattern={key === "hsn_code" ? "[0-9]{4,8}" : ".*\\S.*"}
        defaultValue={
          key === "sub_category" &&
          category !== (item ? value(item, "category") : "")
            ? ""
            : initial
        }
        placeholder={
          choices.has(key)
            ? "Enter value"
            : key === "product_name"
              ? "Type Here"
              : "Type"
        }
        required={["category", "product_name", "product_code"].includes(key)}
      />
    );
  }
  return (
    <form onSubmit={submit} className="grid min-w-0 gap-panel pb-8">
      <h1 className="flex items-center gap-4 text-page font-medium">
        <span className="grid size-[clamp(48px,3.35vw,72px)] place-items-center rounded-control bg-off-white">
          <Building2 className="size-7!" />
        </span>
        {item ? "Edit Item" : "Add new Item"}
      </h1>
      {groups.map((g) => (
        <section key={g.title} className={panel}>
          <h2 className="mb-section text-page font-medium">{g.title}</h2>
          <div className="grid grid-cols-1 gap-x-section gap-y-panel md:grid-cols-4">
            {g.fields.map(([key, label]) => (
              <label
                key={key}
                className={
                  "grid min-w-0 content-start gap-2 text-field " +
                  (key === "item_description"
                    ? "md:col-span-4"
                    : key === "brand" || key === "product_image"
                      ? "md:col-span-1"
                      : "md:col-span-2")
                }
              >
                {label}
                {control(key)}
              </label>
            ))}
          </div>
        </section>
      ))}
      <section className={panel + " grid gap-4 sm:grid-cols-2"}>
        <label>
          Quantity
          <input
            name="quantity"
            className={input}
            type="number"
            min="0.001"
            step="0.001"
            required
            defaultValue={item ? value(item, "quantity") : ""}
          />
        </label>
        <label>
          Unit of measure
          <input
            className={input}
            name="uom"
            required
            maxLength={50}
            defaultValue={item ? value(item, "unit") : ""}
          />
        </label>
      </section>
      <div className="flex flex-wrap justify-between gap-3">
        <button
          className={button}
          type="button"
          onClick={close}
          disabled={busy}
        >
          <ArrowLeft />
          Inventory
        </button>
        <div className="flex gap-3">
          <button
            className={button}
            type="button"
            onClick={close}
            disabled={busy}
          >
            <X />
            Cancel
          </button>
          <button className={primary} disabled={!enabled || busy}>
            <Check />
            {item ? "Save Changes" : "Add Product"}
          </button>
        </div>
      </div>
      {!enabled && (
        <p className="text-secondary" role="status">
          Preview only. Product saving is unavailable. Leaving this form
          discards changes.
        </p>
      )}
    </form>
  );
}
