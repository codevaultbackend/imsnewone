import { protectedRequest } from "../auth/session";
import {
  dashboard,
  verify,
  params,
  ledger,
  type Scope,
  type Dashboard,
  type Ledger,
} from "./model";
export const routes = {
  dashboard: "sales/dashboard-user-sales",
  documents: process.env.NEXT_PUBLIC_SALES_DOCUMENTS || "",
  save: process.env.NEXT_PUBLIC_SALES_SAVE || "",
  pdf: process.env.NEXT_PUBLIC_SALES_PDF || "",
};
export async function loadDashboard(
  s: Scope,
  search: string,
  signal: AbortSignal,
  requestedPage?: number,
) {
  const q = params(s);
  q.set("limit", requestedPage ? "5" : "100");
  if (search) q.set("search", search);
  async function page(i: number) {
    q.set("page", String(i));
    const parsed = dashboard.safeParse(
      await protectedRequest(routes.dashboard + "?" + q, { signal }),
    );
    if (!parsed.success || parsed.data.pagination.page !== i)
      throw Error("Unexpected sales dashboard response.");
    return verify(parsed.data, s);
  }
  if (requestedPage) return page(requestedPage);
  const result: Dashboard = await page(1);
  for (let i = 2; i <= result.pagination.totalPages; i++)
    result.customers.push(...(await page(i)).customers);
  return result;
}
export const empty: Ledger = { clients: [], records: [] };
export function readLocal(key: string) {
  try {
    return ledger.parse(JSON.parse(sessionStorage.getItem(key) || "null"));
  } catch {
    return empty;
  }
}
export async function readDocuments(s: Scope, signal: AbortSignal) {
  return ledger.parse(
    await protectedRequest(routes.documents + "?" + params(s), { signal }),
  );
}
export async function save(
  s: Scope,
  key: string,
  next: Ledger,
  change: Partial<Ledger>,
) {
  if (routes.save || routes.documents) {
    if (!routes.save || !routes.documents)
      throw Error("Both document routes are required.");
    return ledger.parse(
      await protectedRequest(routes.save + "?" + params(s), {
        method: "POST",
        data: change,
      }),
    );
  }
  sessionStorage.setItem(key, JSON.stringify(next));
  return next;
}
