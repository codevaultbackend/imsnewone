import { z } from "zod";
import { context, scoped } from "../inventory/api";
import type { IMSUser } from "../auth/contracts";
const metric = z.number().nonnegative().nullish();
const count = z.object({ count: z.number().nonnegative() });
const response = context.extend({
  dashboard: z.object({
    inventory: z
      .object({ inventory_value: metric, total_items: metric })
      .nullish(),
    sales: z
      .object({
        pending_orders: metric,
        completed_orders: metric,
        sales_returns: metric,
      })
      .nullish(),
    purchase: z
      .object({
        pending_orders: metric,
        received_orders: metric,
        purchase_returns: metric,
      })
      .nullish(),
    stock_status: z
      .object({ in_stock: count, low_stock: count, out_of_stock: count })
      .nullish(),
    inventory_chart: z
      .array(
        z.object({
          week: z.string(),
          start_date: z.string(),
          end_date: z.string(),
          stock_in: z.number(),
          stock_out: z.number(),
        }),
      )
      .nullish(),
  }),
});
export function readReport(raw: unknown, user: IMSUser) {
  const result = response.parse(raw),
    account = scoped(user, result),
    d = result.dashboard,
    s = d.stock_status,
    p = account.permissions;
  return {
    account,
    inventoryValue: p.inventory ? d.inventory?.inventory_value : null,
    purchase: p.purchase
      ? {
          pending: d.purchase?.pending_orders,
          completed: d.purchase?.received_orders,
          returns: d.purchase?.purchase_returns,
        }
      : undefined,
    sales: p.sales
      ? {
          pending: d.sales?.pending_orders,
          completed: d.sales?.completed_orders,
          returns: d.sales?.sales_returns,
        }
      : undefined,
    stock:
      p.inventory && s
        ? {
            available: s.in_stock.count,
            low: s.low_stock.count,
            out: s.out_of_stock.count,
          }
        : undefined,
    movement: p.inventory
      ? d.inventory_chart?.map((r) => ({
          label: r.week,
          incoming: r.stock_in,
          outgoing: r.stock_out,
          range: r.start_date + " – " + r.end_date,
        }))
      : undefined,
  };
}
export type Report = ReturnType<typeof readReport>;
