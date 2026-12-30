"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  ListFilter,
  Pencil,
  Trash2,
  PackageOpen,
} from "lucide-react";
import Register from "../sales/Register";
import Link from "next/link";
import Shell from "@/components/workspace/Shell";
import { employeeMenu, companyName } from "@/features/workspace/userMenu";
import type { IMSUser } from "@/features/auth/contracts";
import {
  categories,
  getInventory,
  columns,
  scoped,
  value,
  type InventoryData,
  type Item,
} from "./api";
import { save, productPath } from "./products";
import Dialog from "@/components/workspace/Dialog";
import ProductForm from "./ProductForm";
import { input, button, primary, panel } from "./styles";
export default function Inventory({ user }: { user: IMSUser }) {
  const [packing, togglePacking] = useState(false),
    [plTerm, findPL] = useState("");
  const [target, ask] = useState<Item>(),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  const [result, set] = useState<{
      page: number;
      data?: InventoryData;
      error?: string;
    }>(),
    [page, go] = useState(1),
    [retry, tick] = useState(0);
  const [query, search] = useState(""),
    [global, find] = useState(""),
    [category, choose] = useState(""),
    [stock, status] = useState("all"),
    [filters, open] = useState(false);
  const [item, edit] = useState<Item | null | undefined>(),
    [selected, select] = useState<number[]>([]);
  useEffect(() => {
    const c = new AbortController();
    getInventory(user, page, c.signal)
      .then((data) => {
        if (!c.signal.aborted) set({ page, data });
      })
      .catch((e) => {
        if (!c.signal.aborted)
          set({
            page,
            error: e instanceof Error ? e.message : "Unable to load inventory.",
          });
      });
    return () => c.abort();
  }, [user, page, retry]);
  const current = result?.page === page ? result : undefined,
    data = current?.data,
    p = data?.pagination;
  const account = data ? scoped(user, data) : user;
  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (data?.items ?? [])
      .map((row, index) => ({ row, index }))
      .filter(
        ({ row }) =>
          (!term ||
            columns.some(([k]) =>
              value(row, k).toLowerCase().includes(term),
            )) &&
          (!category || value(row, "category") === category) &&
          (stock === "all" || value(row, "stock_status") === stock),
      );
  }, [query, data, category, stock]);
  const menu = employeeMenu(account, "inventory"),
    matches = menu.filter((m) =>
      m.label.toLowerCase().includes(global.trim().toLowerCase()),
    );
  function change(n: number) {
    select([]);
    go(n);
    set(undefined);
    tick((x) => x + 1);
  }
  function show(r?: Item | null) {
    edit(r);
    window.scrollTo(0, 0);
  }
  return (
    <Shell
      user={account}
      title="Inventory"
      company={companyName(account)}
      items={menu}
      search={
        packing
          ? {
              query: plTerm,
              onQuery: findPL,
              placeholder: "Search packing lists",
            }
          : { query: global, onQuery: find, placeholder: "Search workspace" }
      }
    >
      {account.permissions.inventory &&
        account.company_id &&
        account.branch_id && (
          <div>
            <button className={button} onClick={() => togglePacking(!packing)}>
              {packing ? "Back to inventory" : "Packing List"}
            </button>
          </div>
        )}
      {packing &&
      account.permissions.inventory &&
      account.company_id &&
      account.branch_id ? (
        <section className="sales stack">
          <h1 className="heading">Packing List</h1>
          <Register
            kind="PL"
            scope={{
              admin: false,
              company: account.company_id,
              branch: account.branch_id,
            }}
            query={plTerm}
            search={findPL}
          />
        </section>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-section">
          {global.trim() && (
            <div className={panel + " flex flex-wrap gap-4"}>
              {matches.length
                ? matches.map((m) => (
                    <Link
                      key={m.href}
                      href={m.href}
                      onClick={() => find("")}
                      className="text-primary"
                    >
                      {m.label}
                    </Link>
                  ))
                : "No matching features"}
            </div>
          )}
          {item !== undefined ? (
            <ProductForm
              item={item}
              data={data}
              close={() => show()}
              saved={() => {
                show();
                change(1);
              }}
            />
          ) : (
            <>
              <h1 className="text-page font-medium leading-[1.35]">
                All Listed Items
              </h1>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex h-control w-full min-w-0 items-center gap-3 rounded-control border border-stroke px-4 text-secondary focus-within:ring-2 focus-within:ring-primary/30 sm:max-w-[min(48%,490px)]">
                  <Search />
                  <input
                    type="search"
                    aria-label="Search inventory"
                    placeholder="Search by product code or product name"
                    className="h-full w-full min-w-0 text-grid text-ink outline-none placeholder:text-placeholder"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                  <button
                    className={button}
                    aria-expanded={filters}
                    onClick={() => open(!filters)}
                  >
                    <ListFilter />
                    Filters{category || stock !== "all" ? " •" : ""}
                  </button>
                  <button
                    className={primary}
                    disabled={!data}
                    onClick={() => show(null)}
                  >
                    <Plus />
                    Add New Item
                  </button>
                </div>
              </div>
              {filters && (
                <div
                  className={panel + " grid gap-4 sm:grid-cols-3 sm:items-end"}
                >
                  <label>
                    Category
                    <select
                      className={input}
                      value={category}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option value="">All Categories</option>
                      {categories(data).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Stock Status
                    <select
                      className={input}
                      value={stock}
                      onChange={(e) => status(e.target.value)}
                    >
                      {[
                        ...new Set([
                          "all",
                          ...(data?.filters.stock_status ?? []),
                        ]),
                      ].map((v) => (
                        <option key={v} value={v}>
                          {v === "all" ? "All Stock" : v.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className={button}
                    onClick={() => {
                      choose("");
                      status("all");
                      search("");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
              {data && Object.keys(data.summary).length > 0 && (
                <dl className="ims-inventory-summary">
                  {Object.entries(data.summary).map(([k, v]) => (
                    <div key={k} className="ims-metric border border-stroke">
                      <dt className="capitalize text-secondary">
                        {k.replaceAll("_", " ")}
                      </dt>
                      <dd>
                        {v == null
                          ? "N/A"
                          : (k === "total_stock_value" ? "₹" : "") +
                            v.toLocaleString("en-IN")}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="min-w-0 overflow-x-auto rounded-panel border border-stroke">
                <table
                  aria-label="Inventory"
                  className="w-full table-fixed text-left text-control accent-primary max-xl:block max-xl:[&_tbody]:block max-xl:[&_thead]:sr-only xl:min-w-[970px]"
                >
                  <thead className="bg-off-white text-grid">
                    <tr className="h-[clamp(56px,3.5vw,76px)] [&>th]:px-2 [&>th]:font-medium">
                      <th className="w-[5%] text-center">
                        <input
                          type="checkbox"
                          className="size-5 align-middle"
                          disabled={!rows.length}
                          aria-label="Select all visible"
                          checked={
                            !!rows.length &&
                            rows.every((r) => selected.includes(r.index))
                          }
                          onChange={(e) =>
                            select(
                              e.target.checked ? rows.map((r) => r.index) : [],
                            )
                          }
                        />
                      </th>
                      <th className="w-[5%]">S. No.</th>
                      {columns.map(([k, l], i) => (
                        <th
                          key={k}
                          className={
                            [
                              "w-[14%]",
                              "w-[11%]",
                              "w-[10%]",
                              "w-[12%]",
                              "w-[8%]",
                              "w-[13%]",
                              "w-[7%]",
                              "w-[7%]",
                            ][i]
                          }
                        >
                          {k === "product_code" ? (
                            <>
                              Product Code/
                              <br />
                              Model Number
                            </>
                          ) : k === "size" ? (
                            <>
                              Size
                              <br />
                              (Sq.mm)
                            </>
                          ) : (
                            l
                          )}
                        </th>
                      ))}
                      <th className="text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!rows.length ? (
                      <tr className="max-xl:block">
                        <td
                          colSpan={11}
                          className="border-t border-stroke max-xl:block"
                        >
                          <div
                            role={current?.error ? "alert" : "status"}
                            className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center text-body text-secondary"
                          >
                            <PackageOpen className="size-8!" />
                            {!current
                              ? "Loading inventory…"
                              : current.error ||
                                (!data?.items.length
                                  ? "No inventory items found."
                                  : "No matching items on this page.")}
                            {current?.error && (
                              <button
                                className={button}
                                onClick={() => change(page)}
                              >
                                Retry
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      rows.map(({ row, index }) => (
                        <tr
                          key={index}
                          className="border-t border-stroke hover:bg-off-white has-checked:bg-primary-soft max-xl:grid max-xl:grid-cols-2 max-xl:gap-4 max-xl:p-4 xl:h-[clamp(72px,4.75vw,100px)] xl:[&>td]:px-2"
                        >
                          <td className="xl:text-center">
                            <input
                              className="size-5 align-middle"
                              type="checkbox"
                              aria-label={"Select item " + (index + 1)}
                              checked={selected.includes(index)}
                              onChange={(e) =>
                                select(
                                  e.target.checked
                                    ? [...selected, index]
                                    : selected.filter((x) => x !== index),
                                )
                              }
                            />
                          </td>
                          <td>{(page - 1) * (p?.limit ?? 20) + index + 1}</td>
                          {columns.map(([k, l]) => (
                            <td key={k}>
                              <span className="block text-caption text-secondary xl:hidden">
                                {l}
                              </span>
                              {value(row, k) || "—"}
                            </td>
                          ))}
                          <td className="max-xl:col-span-2">
                            <div className="flex xl:justify-center">
                              <button
                                aria-label="Edit item"
                                onClick={() => show(row)}
                                className="p-2"
                              >
                                <Pencil />
                              </button>
                              <button
                                className="p-2 text-danger"
                                disabled={!productPath("delete", row)}
                                onClick={() => {
                                  ask(row);
                                  fail("");
                                }}
                                aria-label="Delete item"
                                title={
                                  productPath("delete", row)
                                    ? "Delete"
                                    : "Product deletion unavailable"
                                }
                              >
                                <Trash2 />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {p && p.total_pages > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    className={button}
                    disabled={!p.has_previous_page}
                    onClick={() => change(page - 1)}
                  >
                    Previous
                  </button>
                  Page {page} of {p.total_pages} · Search and filters apply to
                  this page
                  <button
                    className={button}
                    disabled={!p.has_next_page}
                    onClick={() => change(page + 1)}
                  >
                    Next
                  </button>
                </div>
              ) : current?.error && page > 1 ? (
                <button className={button} onClick={() => change(1)}>
                  First page
                </button>
              ) : null}
            </>
          )}
        </div>
      )}
      {target && (
        <Dialog
          title="Delete item?"
          close={() => {
            if (!busy) ask(undefined);
          }}
        >
          <p>
            {value(target, "product_name")} · {value(target, "product_code")}
          </p>
          <p role="alert">{error}</p>
          <button
            className={button}
            disabled={busy}
            onClick={() => ask(undefined)}
          >
            Cancel
          </button>
          <button
            className={primary}
            disabled={busy}
            onClick={async () => {
              lock(true);
              try {
                await save("delete", target);
                ask(undefined);
                change(1);
              } catch (e) {
                fail(e instanceof Error ? e.message : "Delete failed");
              } finally {
                lock(false);
              }
            }}
          >
            Delete item
          </button>
        </Dialog>
      )}
    </Shell>
  );
}
