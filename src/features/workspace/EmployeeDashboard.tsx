"use client";
import { DashboardStock } from "../inventory/Stock";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Users } from "lucide-react";
import type { IMSUser } from "@/features/auth/contracts";
import { modulePath } from "@/features/auth/routes";
import { protectedRequest } from "@/features/auth/session";
import { api } from "@/config/api";
import Shell from "@/components/workspace/Shell";
import { companyName, employeeMenu } from "./userMenu";

import { readReport, type Report } from "./userReport";
const Graphs = dynamic(() => import("./Graphs"), {
  ssr: false,
  loading: () => <p role="status">Loading charts…</p>,
});
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const card =
  "ims-metric flex min-w-0 flex-col justify-between gap-5 border border-stroke bg-white hover:border-primary/50";
const number =
  "block font-medium tabular-nums text-[clamp(22px,1.7vw,35px)] leading-tight";
function OrderCard({
  kind,
  data,
}: {
  kind: "purchase" | "sales";
  data?: Report;
}) {
  const sales = kind === "sales";
  const labels = sales
    ? ["Pending SO’s", "Completed orders", "Sales Returns"]
    : ["Pending PO’s", "Received orders", "Purchase Returns"];
  return (
    <Link className={card} href={modulePath(kind)}>
      <div className="flex items-center justify-between text-[clamp(18px,1.12vw,23px)] font-medium">
        {sales ? "Sales" : "Purchase"} Overview
        <ChevronRight className="2xl:size-8!" />
      </div>
      <dl className="grid grid-cols-3 gap-2">
        {(["pending", "completed", "returns"] as const).map((field, i) => (
          <div
            className="flex min-w-0 flex-col justify-between gap-2"
            key={field}
          >
            <dt className="text-[clamp(12px,.83vw,17px)] leading-snug text-secondary">
              {labels[i]}
            </dt>
            <dd className={number}>
              {data?.[kind]?.[field]?.toLocaleString("en-IN") ??
                (data ? "N/A" : "—")}
            </dd>
          </div>
        ))}
      </dl>
    </Link>
  );
}
export default function EmployeeDashboard({
  user,
  reports = false,
}: {
  user: IMSUser;
  reports?: boolean;
}) {
  const [query, search] = useState("");
  const [result, set] = useState<{ data?: Report }>();
  const [counter, retry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    protectedRequest(api.userAnalytics, { signal: c.signal })
      .then((raw) => readReport(raw, user))
      .then((data) => {
        if (!c.signal.aborted) set({ data });
      })
      .catch(() => {
        if (!c.signal.aborted) set({});
      });
    return () => c.abort();
  }, [user, counter]);
  const data = result?.data,
    account = data?.account ?? user,
    permissions = account.permissions;
  const stock = data?.stock;
  const items = employeeMenu(account, reports ? "reports" : undefined);
  const term = query.trim().toLowerCase();
  const matches = items.filter((i) => i.label.toLowerCase().includes(term));
  const total =
    Number(permissions.inventory) +
    Number(permissions.sales) +
    Number(permissions.purchase);
  const storeName =
    account.store_name || account.branch_name || "Assigned store";
  return (
    <Shell
      user={user}
      title={"Store > " + storeName}
      items={items}
      company={companyName(account)}
      search={{ query, onQuery: search, placeholder: "Search" }}
    >
      <div className="grid min-w-0 grid-cols-1 gap-6 xl:gap-[26px] xl:pt-[10px]">
        {term && (
          <section
            aria-label="Search results"
            className="flex flex-wrap gap-4 rounded-xl border border-stroke p-4"
          >
            {matches.length
              ? matches.map((i) => (
                  <Link
                    key={i.href}
                    href={i.href}
                    onClick={() => search("")}
                    className="text-primary hover:underline"
                  >
                    {i.label}
                  </Link>
                ))
              : "No matching features"}
          </section>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-medium! text-page! leading-tight!">
            {reports ? "Reports" : "Hi, " + user.name.trim().split(/\s+/)[0]}
          </h1>
        </div>
        {!total ? (
          <p className="rounded-panel border border-stroke p-panel">
            No modules assigned. Contact your administrator.
          </p>
        ) : !data ? (
          <div role="status">
            {result ? (
              <>
                <p>Could not load dashboard.</p>
                <button
                  className="text-primary"
                  onClick={() => {
                    set(undefined);
                    retry((x) => x + 1);
                  }}
                >
                  Retry
                </button>
              </>
            ) : (
              "Loading dashboard…"
            )}
          </div>
        ) : (
          <>
            <div
              className={
                "grid min-w-0 gap-section " +
                (total === 3
                  ? "sm:grid-cols-2 xl:grid-cols-[1fr_1.54fr_1.54fr] sm:max-xl:[&>a:first-child]:col-span-full"
                  : total === 2
                    ? "md:grid-cols-2"
                    : "grid-cols-1")
              }
            >
              {permissions.inventory && (
                <Link href={modulePath("inventory")} className={card}>
                  <span className="grid size-12 place-items-center rounded-lg bg-primary-soft text-primary 2xl:size-[52px]">
                    <Users className="size-7! 2xl:size-7!" strokeWidth={1.5} />
                  </span>
                  <div>
                    <div className="mb-2 text-[clamp(14px,.83vw,17px)] text-secondary">
                      Inventory value
                    </div>
                    <strong className={number}>
                      {data?.inventoryValue != null
                        ? money.format(data.inventoryValue)
                        : data
                          ? "N/A"
                          : "—"}
                    </strong>
                  </div>
                </Link>
              )}
              {permissions.purchase && (
                <OrderCard kind="purchase" data={data} />
              )}
              {permissions.sales && <OrderCard kind="sales" data={data} />}
            </div>
            {permissions.inventory && (
              <div className="min-w-0 xl:[&>div]:gap-[26px] [&_h2]:text-[18px]! [&_h2]:font-medium!">
                <Graphs
                  title="Inventory management"
                  status="Stock Status"
                  keys={["Stock In", "Stock Out"]}
                  plot={data?.movement ?? []}
                  slices={
                    stock
                      ? [
                          { label: "In Stock", value: stock.available },
                          { label: "Low Stock", value: stock.low },
                          { label: "Out of Stock", value: stock.out },
                        ]
                      : []
                  }
                  filter={<span className="text-secondary">Weekly</span>}
                />
              </div>
            )}
            {!reports && permissions.inventory && (
              <DashboardStock
                key={user.id + "-" + user.branch_id}
                user={user}
              />
            )}
            {reports && permissions.inventory && data?.movement && (
              <div className="overflow-x-auto rounded-2xl border border-stroke">
                <table className="w-full text-left tabular-nums [&_th]:p-4 [&_td]:p-4 [&_tr]:border-b [&_tr]:border-stroke">
                  <thead className="bg-primary-soft">
                    <tr>
                      <th>Period</th>
                      <th>Stock In</th>
                      <th>Stock Out</th>
                      <th>Net change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.movement.map((r, i) => (
                      <tr key={i}>
                        <td>{r.label}</td>
                        <td>{r.incoming}</td>
                        <td>{r.outgoing}</td>
                        <td>{r.incoming - r.outgoing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </Shell>
  );
}
