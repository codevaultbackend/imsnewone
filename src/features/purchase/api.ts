import { z } from "zod";
import type { IMSUser } from "../auth/contracts";
import { protectedRequest } from "../auth/session";
import { unwrap } from "../rfq/model";
export type Data = Record<string, unknown>;
export const object = (v: unknown): Data =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Data) : {};
export function text(v: unknown, fallback = "—") {
  return typeof v === "number" || (typeof v === "string" && v.trim())
    ? String(v)
    : fallback;
}
export function arr(v: unknown) {
  return Array.isArray(v) ? v.map(object) : [];
}
export const uuid = (v: unknown) => z.uuid().parse(v);
export function store(u: IMSUser) {
  if (
    !u.is_active ||
    u.role !== "user" ||
    !u.company_id ||
    !u.branch_id ||
    !(u.branches.includes("ALL") || u.branches.includes(u.branch_id))
  )
    throw Error("An assigned company and active store are required.");
  return "companies/" + u.company_id + "/stores/" + u.branch_id + "/";
}
export function scoped(u: IMSUser, d: Data) {
  store(u);
  const c = d.companyId ?? object(d.company).id,
    b = d.branchId ?? object(d.store).id;
  if (
    (c != null && String(c) !== String(u.company_id)) ||
    (b != null && String(b) !== String(u.branch_id))
  )
    throw Error("This record belongs to another store.");
  return d;
}
export async function read(u: IMSUser, path: string, signal?: AbortSignal) {
  store(u);
  const data = scoped(
    u,
    object(unwrap(await protectedRequest(path, { signal }))),
  );
  if (!Object.keys(data).length) throw Error("No record returned.");
  return data;
}
export type Kind = "rfqs" | "grns" | "purchases";
export async function listing(
  u: IMSUser,
  kind: Kind,
  q: URLSearchParams,
  signal: AbortSignal,
) {
  const data = await read(u, store(u) + kind + "?" + q, signal);
  const rows = data[kind === "purchases" ? "suppliers" : kind];
  if (!Array.isArray(rows)) throw Error("Unexpected store list response.");
  return {
    rows: arr(rows).map((r) => scoped(u, r)),
    summary: object(data.summary),
    pagination: object(data.pagination),
    invoicePagination: object(data.invoicePagination),
  };
}
export function money(v: unknown) {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text(v));
  return m
    ? m[1] +
        "₹" +
        BigInt(m[2]).toLocaleString("en-IN") +
        (m[3] && !/^0+$/.test(m[3]) ? "." + m[3] : "")
    : "—";
}
export function canEdit(u: IMSUser, d: Data) {
  return (
    u.permissions.purchase &&
    [String(u.id), u.employee_code]
      .filter(Boolean)
      .includes(String(d.createdBy)) &&
    d.approvalStatus === "pending" &&
    (d.receivingStatus ?? d.status) === "pending" &&
    arr(d.items).every((x) => Number(x.receivedQuantity) === 0) &&
    object(d.actions).canEdit !== false
  );
}
export function canConvert(u: IMSUser, d: Data) {
  return (
    u.permissions.purchase &&
    d.approvalStatus === "approved" &&
    object(d.actions).canConvertToPurchase === true &&
    d.inventoryPosted !== false &&
    (!d.purchaseStatus || d.purchaseStatus === "not_converted")
  );
}
export function localDate() {
  const t = new Date();
  return new Date(+t - t.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function conversion(d: Data, invoiceDate: string, code: string) {
  const rfq = object(d.rfqDetails);
  if (!z.iso.date().safeParse(invoiceDate).success || invoiceDate > localDate())
    throw Error("Choose a valid invoice date up to today.");
  if (
    d.inventoryPosted !== true ||
    d.purchaseStatus !== "not_converted" ||
    d.approvalStatus !== "approved" ||
    !text(d.supplierName || rfq.supplierName, "") ||
    !arr(d.items).length ||
    arr(d.items).some((x) => !validPrice(x.unitPrice, x.gstPercent))
  )
    throw Error(
      "Conversion requires an approved, priced, inventory-posted GRN with a supplier and no previous conversion.",
    );
  if (text(d.supplierGstin || rfq.supplierGstin, "")) return { invoiceDate };
  if (!code.trim()) throw Error("Enter the existing supplier code.");
  return { invoiceDate, supplierCode: code.trim() };
}
function validPrice(p: unknown, g: unknown) {
  return (
    /^\d{1,12}(\.\d{1,4})?$/.test(text(p)) &&
    Number(p) > 0 &&
    /^\d{1,3}(\.\d{1,2})?$/.test(text(g)) &&
    Number(g) <= 100
  );
}
export const preview = z.object({
  rfqId: z.uuid(),
  rfqNumber: z.string(),
  companyId: z.coerce.string(),
  branchId: z.coerce.string(),
  items: z
    .array(
      z.object({
        rfqItemId: z.uuid(),
        itemCode: z.string().min(1),
        materialDescription: z.string(),
        brand: z.string().nullish(),
        family: z.string().nullish(),
        hsnCode: z.string().nullish(),
        uom: z.string().min(1),
        requiredQuantity: z.coerce.number().positive(),
        availableQuantity: z.coerce.number().nonnegative(),
        reservedQuantity: z.coerce.number().default(0),
        previouslyReceivedQuantity: z.coerce.number().default(0),
      }),
    )
    .min(1)
    .refine(
      (lines) => new Set(lines.map((x) => x.rfqItemId)).size === lines.length,
    ),
});
export type Preview = z.infer<typeof preview>;
export function receipt(r: Preview, f: FormData, requestId: string) {
  const field = (k: string) => String(f.get(k) ?? "").trim();
  const invoiceNumber = field("invoiceNumber"),
    receivingDate = field("receivingDate");
  if (!invoiceNumber || !z.iso.date().safeParse(receivingDate).success)
    throw Error("Enter invoice number and receiving date.");
  const items = r.items.flatMap((x, i) => {
    const received = field("received" + i),
      accepted = field("accepted" + i) || received;
    if (!received && !accepted) return [];
    if (
      ![received, accepted].every((v) => /^\d{1,13}(\.\d{1,3})?$/.test(v)) ||
      Number(accepted) > Number(received) ||
      Number(received) > x.availableQuantity
    )
      throw Error("Check received and accepted quantities on row " + (i + 1));
    if (!Number(accepted)) return [];
    const unitPrice = field("price" + i),
      gstPercent = field("gst" + i),
      category = field("category" + i);
    if (!validPrice(unitPrice, gstPercent) || !category)
      throw Error(
        "Enter category, positive unit price and GST from 0 to 100 on row " +
          (i + 1),
      );
    const {
      rfqItemId,
      itemCode,
      brand,
      family,
      hsnCode,
      materialDescription,
      uom,
    } = x;
    return [
      {
        rfqItemId,
        itemCode,
        brand,
        family,
        hsnCode,
        materialDescription,
        uom,
        quantity: Number(accepted),
        category,
        productName: materialDescription,
        unitPrice,
        gstPercent,
      },
    ];
  });
  if (!items.length) throw Error("Enter at least one accepted quantity.");
  return { rfqId: r.rfqId, requestId, invoiceNumber, receivingDate, items };
}
export async function invoiceFile(id: string) {
  const blob = await protectedRequest("/api/grn/" + uuid(id) + "/invoice", {
    responseType: "blob",
  });
  if (!(blob instanceof Blob) || !blob.size)
    throw Error("Invoice unavailable.");
  const bytes = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  const mime =
    String.fromCharCode(...bytes) === "%PDF-"
      ? "application/pdf"
      : bytes[0] === 255 && bytes[1] === 216
        ? "image/jpeg"
        : bytes[0] === 137 && bytes[1] === 80
          ? "image/png"
          : "";
  if (!mime) throw Error("Unsupported invoice format.");
  return new Blob([blob], { type: mime });
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
