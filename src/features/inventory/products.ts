import { protectedRequest } from "@/features/auth/session";
import { fieldName, value, type Item } from "./api";
export const paths = {
  create: process.env.NEXT_PUBLIC_PRODUCT_CREATE,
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
export async function save(
  action: keyof typeof paths,
  row: Item | null,
  form?: HTMLFormElement,
) {
  const path = productPath(action, row);
  if (!path) throw Error("Product service unavailable.");
  const data = form ? new FormData() : undefined;
  if (form && data)
    for (const [key, v] of new FormData(form)) {
      if (typeof v === "string") {
        if (v.trim()) data.set(fieldName(key), v.trim());
      } else if (v.size) data.set(fieldName(key), v);
    }
  const result = await protectedRequest(path, {
    method:
      action === "create" ? "POST" : action === "update" ? "PATCH" : "DELETE",
    data,
  });
  if (
    !result ||
    typeof result !== "object" ||
    !("success" in result) ||
    result.success !== true
  )
    throw Error("Save not confirmed. Refresh inventory before retrying.");
}
