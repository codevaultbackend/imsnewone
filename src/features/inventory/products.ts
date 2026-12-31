import { receivingRoot } from "./receiving";
import { protectedRequest } from "@/features/auth/session";
import { fieldName, value, type Item } from "./api";
export const paths = {
  create: process.env.NEXT_PUBLIC_PRODUCT_CREATE?.trim() || receivingRoot,
  update: process.env.NEXT_PUBLIC_PRODUCT_UPDATE,
  delete: process.env.NEXT_PUBLIC_PRODUCT_DELETE,
};
export function productPath(action: keyof typeof paths, row: Item | null) {
  const path = paths[action]?.trim();
  if (!path) return "";
  if (action === "create") return path;
  const id = row && value(row, "id");
  return id && /^[\w-]+$/.test(id) && path.includes("{id}")
    ? path.replace("{id}", id)
    : "";
}
export function productPayload(fields: FormData) {
  const data = new FormData();
  for (const [key, v] of fields) {
    if (typeof v === "string") {
      if (v.trim()) data.set(fieldName(key), v.trim());
    } else if (v.size) data.set(fieldName(key), v);
  }
  return data;
}

export function receivingPayload(
  data: FormData,
  format = process.env.NEXT_PUBLIC_INVENTORY_IN_FORMAT?.trim() || "auto",
) {
  if (!["auto", "json", "multipart"].includes(format))
    throw Error("Invalid inventory request format.");
  if (data.has("productImage") && format === "json")
    throw Error("Remove the image for JSON submission.");
  if (format === "multipart" || data.has("productImage")) return data;
  return {
    ...Object.fromEntries(data),
    quantity: Number(data.get("quantity")),
  };
}
export async function createProduct(fields: FormData) {
  const path = productPath("create", null);
  if (!path) throw Error("Set NEXT_PUBLIC_PRODUCT_CREATE and restart Next.js.");
  const data = productPayload(fields);
  for (const key of [
    "category",
    "productName",
    "productCode",
    "quantity",
    "uom",
  ]) {
    if (!data.get(key)) throw Error("Missing field " + key);
  }
  const quantity = Number(data.get("quantity"));
  if (!Number.isFinite(quantity) || quantity < 0.001)
    throw Error("Invalid quantity.");
  const hsn = data.get("hsnCode");
  if (hsn && !/^[0-9]{4,8}$/.test(String(hsn)))
    throw Error("Enter 4 to 8 HSN digits.");
  const body = path === receivingRoot ? receivingPayload(data) : data;
  const result = await protectedRequest(path, { method: "POST", data: body });
  confirmSave(result);
  return result;
}

export async function save(
  action: keyof typeof paths,
  row: Item | null,
  form?: HTMLFormElement,
) {
  if (action === "create") {
    if (!form) throw Error("Product form required.");
    await createProduct(new FormData(form));
    return;
  }
  const path = productPath(action, row);
  if (!path) throw Error("Product service unavailable.");
  const result = await protectedRequest(path, {
    method: action === "update" ? "PATCH" : "DELETE",
    data: form ? productPayload(new FormData(form)) : undefined,
  });
  confirmSave(result);
}

function confirmSave(result: unknown) {
  if (
    !result ||
    typeof result !== "object" ||
    !("success" in result) ||
    result.success !== true
  )
    throw Error("Save not confirmed. Refresh inventory before retrying.");
}
