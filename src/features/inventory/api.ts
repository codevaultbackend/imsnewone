import { z } from "zod";
import { protectedRequest } from "@/features/auth/session";
import type { IMSUser } from "@/features/auth/contracts";

export const context = z.object({
  success: z.literal(true),

  user: z.object({
    id: z.number(),
  }),

  company: z.object({
    id: z.number(),
    company_name: z.string(),
  }),

  store: z.object({
    id: z.number(),
    name: z.string(),
  }),

  permissions: z.object({
    inventory: z.boolean(),
    sales: z.boolean(),
    purchase: z.boolean(),
  }),
});

export function scoped(
  user: IMSUser,
  d: z.infer<typeof context>,
) {
  if (
    !user.is_active ||
    user.role !== "user" ||
    user.id !== d.user.id ||
    user.company_id !== d.company.id ||
    !(
      user.branches.includes("ALL") ||
      user.branches.includes(d.store.id)
    )
  ) {
    throw Error("Store or employee scope mismatch.");
  }

  return {
    ...user,
    company_name: d.company.company_name,
    store_name: d.store.name,

    permissions: {
      inventory:
        user.permissions.inventory &&
        d.permissions.inventory,

      sales:
        user.permissions.sales &&
        d.permissions.sales,

      purchase:
        user.permissions.purchase &&
        d.permissions.purchase,
    },
  };
}

const n = z.number().int().nonnegative();

const response = context.extend({
  items: z.array(
    z.record(z.string(), z.unknown()),
  ),

  summary: z.record(
    z.string(),
    z.number().nullable(),
  ),

  filters: z.object({
    categories: z.array(z.unknown()),
    stock_status: z.array(z.string()),
  }),

  pagination: z.object({
    page: n,
    limit: n,
    total_items: n,
    total_pages: n,
    has_next_page: z.boolean(),
    has_previous_page: z.boolean(),
  }),
});

export type InventoryData = z.infer<typeof response>;

export type Item = InventoryData["items"][number];

export async function getInventory(
  user: IMSUser,
  page: number,
  signal: AbortSignal,
) {
  if (
    !user.is_active ||
    user.role !== "user" ||
    user.permissions.inventory !== true
  ) {
    throw Error("Access denied.");
  }

  const parsed = response.safeParse(
    await protectedRequest(
      "inventory-USER" +
        (page === 1 ? "" : "?page=" + page),
      { signal },
    ),
  );

  if (!parsed.success) {
    throw Error("Inventory response could not be read.");
  }

  const d = parsed.data;

  if (!scoped(user, d).permissions.inventory) {
    throw Error("Inventory access denied.");
  }

  if (
    d.pagination.total_pages &&
    d.pagination.page !== page
  ) {
    throw Error("Server did not return the requested page.");
  }

  return d;
}

export const columns = [
  ["product_name", "Product Name"],
  ["product_code", "Product Code/Model Number"],
  ["category", "Category"],
  ["sub_category", "Sub Category"],
  ["brand", "Brand"],
  ["hsn_code", "HSN Code"],
  ["unit", "Unit"],
  ["size", "Size (Sq.mm)"],
] as const;

// Backend field mapping
const aliases: Record<string, string[]> = {
  product_name: [
    "item_name",
    "name",
  ],

  product_code: [
    "model_number",
    "sku",
    "item_code",
  ],

  category: [
    "category_name",
  ],

  sub_category: [
    "subcategory",
    "sub_category_name",
  ],

  hsn_code: [
    "hsn",
  ],

  size: [
    "size_sq_mm",
    "sizeSqMm",
    "sizeSqMM",
  ],

  unit: [
    "uom",
  ],
};

export function fieldName(key: string) {
  return key === "standard_is"
    ? "standardIS"
    : key.replace(
        /_([a-z])/g,
        (_, x) => x.toUpperCase(),
      );
}

// Read actual backend values
export function value(
  row: Item,
  key: string,
): string {
  const keys = [
    key,
    fieldName(key),
    ...(aliases[key] ?? []),
  ];

  for (const k of keys) {
    const v = row[k];

    if (
      typeof v === "number" &&
      Number.isFinite(v)
    ) {
      return String(v);
    }

    if (
      typeof v === "string" &&
      v.trim()
    ) {
      return v.trim();
    }

    if (
      v &&
      typeof v === "object" &&
      "name" in v &&
      typeof v.name === "string" &&
      v.name.trim()
    ) {
      return v.name.trim();
    }
  }

  return "";
}

// Display-only fallback for inventory table
export function displayValue(
  row: Item,
  key: string,
): string {
  const direct = value(row, key);

  // Always prefer actual API data
  if (key !== "size" || direct) {
    return direct;
  }

  const name = value(row, "product_name");

  const match = name.match(
    /\b(\d+(?:\.\d+)?)\s*(?:sq\.?\s*mm\b|mm(?:²|2)(?!\w))/i,
  );

  return match?.[1] ?? "";
}

export function categories(d?: InventoryData) {
  return [
    ...new Set(
      [
        ...(d?.filters.categories ?? []).map(
          (c) =>
            typeof c === "string"
              ? c
              : c && typeof c === "object"
                ? value(c as Item, "category") ||
                  value(c as Item, "name")
                : "",
        ),

        ...(d?.items ?? []).map(
          (r) => value(r, "category"),
        ),
      ].filter(Boolean),
    ),
  ];
}