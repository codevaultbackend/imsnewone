"use client";
import { useState } from "react";
import { employeeMenu, companyName } from "./userMenu";
import { type IMSUser, canAccess } from "@/features/auth/contracts";
import { featureNames as labels, type Feature } from "@/features/auth/routes";
import Shell from "@/components/workspace/Shell";
import { ui as s } from "@/components/workspace/ui";
const details = {
  rfq: ["Request for quotation", "Supplier", "RFQ"],
  grn: ["Goods receipt note", "Supplier", "GRN"],
  sales: ["Sales orders", "Customer", "Sale"],
  purchase: ["Purchase orders", "Supplier", "Purchase"],
  inventory: ["Stock count", "Location", "Count"],
};
export default function EmployeeModule({
  user,
  current,
}: {
  user: IMSUser;
  current: Exclude<Feature, "reports">;
}) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<
    { party: string; item: string; qty: number; branch: string }[]
  >([]);
  const items = employeeMenu(user, current);
  const [heading, party, action] = details[current];
  const filtered = rows.filter((r) =>
    [r.item, r.party, r.branch]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <Shell
      user={user}
      title={labels[current]}
      company={companyName(user)}
      items={items}
      search={{ query, onQuery: setQuery, placeholder: "Search drafts" }}
    >
      <h1>{labels[current]}</h1>
      <section className={s.box}>
        <h2>{heading}</h2>
        <p className={s.note}>
          Local drafts only. Leaving this screen clears them. No transactions
          are submitted.
        </p>
        {user.branches.length ? (
          <form
            className={s.form}
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              const branch = String(data.get("branch")),
                item = String(data.get("item")).trim(),
                name = String(data.get("party")).trim(),
                qty = Number(data.get("qty"));
              if (
                !canAccess(
                  user,
                  current === "rfq" || current === "grn" ? "purchase" : current,
                  Number(branch),
                ) ||
                (current === "grn" && !canAccess(user, "inventory", Number(branch))) ||
                !item ||
                !name ||
                !Number.isSafeInteger(qty) ||
                qty < (current === "inventory" ? 0 : 1)
              )
                return;
              setRows([{ party: name, item, qty, branch }, ...rows]);
              form.reset();
              setQuery("");
            }}
          >
            <label>
              Branch ID
              {user.branches.includes("ALL") ? (
                <input
                  name="branch"
                  required
                  type="number"
                  min="1"
                  max="9007199254740991"
                />
              ) : (
                <select name="branch">
                  {user.branches.map((id) => (
                    <option key={id}>{id}</option>
                  ))}
                </select>
              )}
            </label>
            <label>
              {party}
              <input required pattern=".*\S.*" maxLength={100} name="party" />
            </label>
            <label>
              Item
              <input required pattern=".*\S.*" maxLength={100} name="item" />
            </label>
            <label>
              Quantity
              <input
                name="qty"
                required
                type="number"
                min={current === "inventory" ? 0 : 1}
                max="999999999"
              />
            </label>
            <button className={s.primary}>Add {action} draft</button>
          </form>
        ) : (
          <p>No branch assigned. Contact your administrator.</p>
        )}
      </section>
      <section className={s.box}>
        <h2>Drafts ({filtered.length})</h2>
        {filtered.length ? (
          filtered.map((r, i) => (
            <div key={i} className={s.line}>
              <span>
                {r.item} × {r.qty} · {r.party} · Branch {r.branch}
              </span>
              <button onClick={() => setRows(rows.filter((x) => x !== r))}>
                Remove
              </button>
            </div>
          ))
        ) : (
          <p>{query ? "No matching drafts." : "No drafts yet."}</p>
        )}
      </section>
    </Shell>
  );
}
