"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  ListFilter,
  Box,
  CalendarDays,
  MoreVertical,
  Pencil,
  Trash2,
  PackageOpen,
} from "lucide-react";
import { StockTable, Metrics, numeric } from "./Stock";
import Receiving from "./Receiving";
import Multi from "./Multi";
import Register from "../sales/Register";
import Link from "next/link";
import Shell from "@/components/workspace/Shell";
import { employeeMenu, companyName } from "@/features/workspace/userMenu";
import type { IMSUser } from "@/features/auth/contracts";
import {
  categories,
  displayValue,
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
  const [receipts, showReceipts] = useState(false),
    [notice, notify] = useState("");
  const [listed, list] = useState(false),
    [actions, menuFor] = useState<Item>(),
    [dates, calendar] = useState(false),
    [day, date] = useState(""),
    [single, mode] = useState(false);
  function switchView(next: boolean) {
    list(next);
    select([]);
    search("");
    status("all");
    choose("");
    date("");
    calendar(false);
    open(false);
    window.scrollTo(0, 0);
  }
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
            [...columns, ["quantity", "Available Qty."]].some(([k]) =>
              displayValue(row, k).toLowerCase().includes(term),
            )) &&
          (!day || value(row, "created_at").slice(0, 10) === day) &&
          (!category || value(row, "category") === category) &&
          (stock === "all" || value(row, "stock_status") === stock),
      );
  }, [query, data, category, stock, day]);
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
    notify("");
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
      {packing && (
        <button className={button} onClick={() => togglePacking(false)}>
          Back to inventory
        </button>
      )}
      {receipts && account.permissions.inventory ? (
        <Receiving
          user={user}
          close={() => {
            showReceipts(false);
            switchView(false);
            change(1);
          }}
        />
      ) : packing &&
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
          {notice && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-primary-soft p-4"
            >
              <span>{notice}</span>
              <button
                className={button}
                onClick={() => {
                  notify("");
                  showReceipts(true);
                }}
              >
                View receipts
              </button>
            </div>
          )}
          {item !== undefined ? (
            <div className="grid min-w-0 gap-4">
              {item === null && (
                <button
                  type="button"
                  className={button + " justify-self-end"}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Switch forms and discard unsaved entries?",
                      )
                    )
                      mode(!single);
                  }}
                >
                  {single ? "Add multiple rows" : "Single product form"}
                </button>
              )}
              {item === null && !single ? (
                <Multi
                  close={() => show()}
                  saved={() => {
                    show();
                    if (item === null)
                      notify(
                        "Inventory IN saved. Stock master updates may appear separately.",
                      );
                    switchView(true);
                    change(1);
                  }}
                />
              ) : (
                <ProductForm
                  item={item}
                  data={data}
                  close={() => show()}
                  saved={() => {
                    show();
                    if (item === null)
                      notify(
                        "Inventory IN saved. Stock master updates may appear separately.",
                      );
                    switchView(true);
                    change(1);
                  }}
                />
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-page font-medium leading-[1.35]!">
                    {listed ? "All Listed Items" : "Inventory"}
                  </h1>
                  {!listed && (
                    <p className="text-secondary text-field mt-2 leading-normal">
                      Total SKUs
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={button}
                    onClick={() => {
                      notify("");
                      showReceipts(true);
                    }}
                  >
                    Inventory IN
                  </button>
                  {listed ? (
                    <button
                      className={button}
                      onClick={() => switchView(false)}
                    >
                      Inventory overview
                    </button>
                  ) : (
                    <>
                      <button
                        className={button}
                        disabled={!data}
                        onClick={() => show(null)}
                      >
                        <Plus />
                        Add New Item
                      </button>
                      <button
                        className={primary}
                        onClick={() => switchView(true)}
                      >
                        <Box />
                        View Inventory
                      </button>
                    </>
                  )}
                </div>
              </div>
              {!listed && <Metrics data={data} />}
              <div className="flex flex-wrap justify-between items-center gap-4">
                <label className="flex h-control w-full min-w-0 items-center gap-3 rounded-control border border-stroke px-4 text-secondary focus-within:ring-2 focus-within:ring-primary/30 md:max-w-[min(31%,490px)]">
                  <Search />
                  <input
                    className="w-full min-w-0 outline-none text-control"
                    placeholder="Search by item, code or HSN"
                    aria-label="Search inventory"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={button}
                    aria-expanded={filters}
                    onClick={() => open(!filters)}
                  >
                    <ListFilter />
                    Filters{category || stock !== "all" ? " •" : ""}
                  </button>
                  {listed ? (
                    <button
                      className={primary}
                      disabled={!data}
                      onClick={() => show(null)}
                    >
                      <Plus />
                      Add New Item
                    </button>
                  ) : (
                    <>
                      <button
                        className={button}
                        aria-expanded={dates}
                        onClick={() => calendar(!dates)}
                      >
                        <CalendarDays />
                        Date{day ? " •" : ""}
                      </button>
                      <button
                        className={button}
                        onClick={() => switchView(true)}
                      >
                        View All Listed Items
                      </button>
                    </>
                  )}
                </div>
              </div>
              {dates && (
                <label className="max-w-xs">
                  Created on
                  <input
                    className={input}
                    type="date"
                    value={day}
                    onChange={(e) => date(e.target.value)}
                  />
                </label>
              )}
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
                      date("");
                      choose("");
                      status("all");
                      search("");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
              {listed && (
                <h2 className="text-field font-medium">All Listed Items</h2>
              )}
              {!rows.length ? (
                <div
                  role="status"
                  className={
                    panel +
                    " grid justify-items-center gap-3 py-10 text-secondary"
                  }
                >
                  <PackageOpen />
                  {current?.error ||
                    (!current
                      ? "Loading inventory…"
                      : !data?.items.length
                        ? "No inventory items found."
                        : "No matching items on this page.")}
                  {current?.error && (
                    <button className={button} onClick={() => change(page)}>
                      Retry
                    </button>
                  )}
                </div>
              ) : !listed ? (
                <StockTable items={rows.map((v) => v.row)} />
              ) : (
                <div className="stockBox">
                  <table
                    className="stockTable listed"
                    aria-label="All listed items"
                  >
                    <thead>
                      <tr>
                        <th>
                          <input
                            type="checkbox"
                            aria-label="Select visible items"
                            checked={rows.every((r) =>
                              selected.includes(r.index),
                            )}
                            onChange={(e) =>
                              select(
                                e.target.checked
                                  ? rows.map((r) => r.index)
                                  : [],
                              )
                            }
                          />
                        </th>
                        <th>S. No.</th>
                        {columns.map(([key, l]) => (
                          <th key={key}>{l}</th>
                        ))}
                        <th>Available Qty.</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ row, index }) => (
                        <tr key={index}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={"Select item " + (index + 1)}
                              checked={selected.includes(index)}
                              onChange={(e) =>
                                select(
                                  e.target.checked
                                    ? [...selected, index]
                                    : selected.filter((i) => i !== index),
                                )
                              }
                            />
                          </td>
                          <td data-label="S. No.">
                            {(page - 1) * (p?.limit ?? 0) + index + 1}
                          </td>
                          {columns.map(([k, l]) => (
                            <td key={k} data-label={l}>
                              {displayValue(row, k) || "—"}
                            </td>
                          ))}
                          <td data-label="Available Qty.">
                            {numeric(value(row, "quantity"))}
                          </td>
                          <td>
                            <button
                              aria-label={
                                "Actions for " + value(row, "product_name")
                              }
                              onClick={() => menuFor(row)}
                            >
                              <MoreVertical />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {actions && (
                <Dialog
                  title={value(actions, "product_name") || "Item actions"}
                  close={() => menuFor(undefined)}
                >
                  <div className="flex gap-3 flex-wrap">
                    <button
                      className={button}
                      onClick={() => {
                        show(actions);
                        menuFor(undefined);
                      }}
                    >
                      <Pencil />
                      Edit item
                    </button>
                    <button
                      className={button}
                      disabled={!productPath("delete", actions)}
                      onClick={() => {
                        ask(actions);
                        menuFor(undefined);
                        fail("");
                      }}
                    >
                      <Trash2 />
                      Delete item
                    </button>
                  </div>
                </Dialog>
              )}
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
              {account.permissions.inventory &&
                account.company_id &&
                account.branch_id && (
                  <button
                    className={button + " justify-self-start"}
                    onClick={() => togglePacking(true)}
                  >
                    Packing List
                  </button>
                )}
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
