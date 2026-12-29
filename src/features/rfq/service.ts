import { protectedRequest } from "../auth/session";
import type { IMSUser } from "../auth/contracts";
import { full, unwrap, type requests } from "./model";
import { read, scoped, store, uuid, object } from "../purchase/api";
export async function get(user: IMSUser, id: string) {
  const raw = await read(user, "/api/rfq/" + uuid(id));
  const rec = scoped(user, object(raw.rfq ?? raw));
  const r = full.parse({ ...rec, status: rec.receivingStatus ?? rec.status });
  if (r.id !== id) throw Error("RFQ mismatch.");
  return r;
}
export function createBody(data: ReturnType<typeof requests>[number]) {
  const {
    companyName,
    deliveryAddress,
    rfqDate,
    requiredBy,
    supplierName,
    supplierGstin,
    billingAddress,
    referenceNumber,
    remarks,
    items,
  } = data;
  return {
    companyName,
    deliveryAddress,
    rfqDate,
    requiredBy,
    supplierName,
    supplierGstin,
    billingAddress,
    referenceNumber,
    remarks,
    items: items.map(
      ({
        itemCode,
        materialDescription,
        quantity,
        uom,
        brand,
        family,
        hsnCode,
      }) => ({
        brand,
        family,
        hsnCode,
        itemCode,
        materialDescription,
        quantity,
        uom,
      }),
    ),
  };
}
export async function save(
  data: ReturnType<typeof requests>[number],
  user: IMSUser,
) {
  store(user);
  if (!user.permissions.purchase) throw Error("Purchase access required.");
  const raw = object(
    unwrap(
      await protectedRequest("/api/rfq", {
        method: "POST",
        data: createBody(data),
      }),
    ),
  );
  const r = scoped(user, object(raw.rfq ?? raw));
  const id = uuid(r.id);
  if (!r.rfqNumber)
    return { ...data, id, rfqNumber: (await get(user, id)).rfqNumber };
  return { ...data, id, rfqNumber: String(r.rfqNumber) };
}
