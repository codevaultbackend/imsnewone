"use client";
import { useState } from "react";
import { Store as Shop, MapPin, Building, CheckCircle } from "lucide-react";
import Dialog from "@/components/workspace/Dialog";
import {
  stores,
  storePath,
  values,
  save,
  type Company,
  type Store,
} from "./management";
import { Data, SaveForm, Fields } from "./Data";
import Employees from "./Employees";
import s from "@/components/workspace/ui";
export default function Dashboard({
  company,
  view,
  query,
  navigate,
}: {
  company: Company;
  view: number;
  query: string;
  navigate: (view: number) => void;
}) {
  const [modal, open] = useState<Store | "add" | null>(null);
  const [selected, choose] = useState<number>();
  const path = storePath(company.id);
  const active = company.status === "ACTIVE";
  return (
    <Data path={path} schema={stores}>
      {({ stores: all }, reload) => {
        const list = all.filter((x) => x.company_id === company.id);
        const rows = list.filter((x) =>
          [x.name, x.code, x.location, x.state]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        );
        const store = list.find((x) => x.id === selected) ?? list[0];
        const counts = [
          list.length,
          list.filter((x) => x.status === "ACTIVE").length,
          list.filter((x) => x.type === "WAREHOUSE").length,
          new Set(list.map((x) => x.state).filter(Boolean)).size,
        ];
        if (view === 2)
          return (
            <>
              <section className={s.box}>
                <h1>Employee Management</h1>
                {store ? (
                  <label className="mt-4">
                    Store
                    <select
                      value={store.id}
                      onChange={(e) => choose(Number(e.target.value))}
                    >
                      {list.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name} · {x.code}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <button className={s.outline} onClick={() => navigate(1)}>
                    Go to stores
                  </button>
                )}
              </section>
              {store && (
                <Employees
                  key={store.id}
                  store={store}
                  active={active && store.status === "ACTIVE"}
                  query={query}
                />
              )}
            </>
          );
        return (
          <>
            {!view && (
              <div className={s.metrics}>
                {["Total Stores", "Active Stores", "Warehouses", "States"].map(
                  (name, i) => {
                    const Icon = [Shop, CheckCircle, Building, MapPin][i];
                    return (
                      <article className={s.metric} key={name}>
                        <Icon />
                        <span>{name}</span>
                        <strong>{counts[i]}</strong>
                      </article>
                    );
                  },
                )}
              </div>
            )}
            {!view && (
              <div className={s.charts}>
                <section className={s.box}>
                  <h2>Stores by type</h2>
                  {["WAREHOUSE", "RETAIL", "HEAD_OFFICE", "FRANCHISE"].map(
                    (type) => {
                      const count = list.filter((x) => x.type === type).length;
                      return (
                        <div key={type} className="mt-4">
                          <div className={s.row}>
                            <span>{type.replace("_", " ")}</span>
                            {count}
                          </div>
                          <div className="bg-off-white rounded-full h-3">
                            <div
                              className="bg-primary h-full rounded-full"
                              style={{
                                width: (100 * count) / (list.length || 1) + "%",
                              }}
                            />
                          </div>
                        </div>
                      );
                    },
                  )}
                </section>
                <section className={s.box}>
                  <h2>Store status</h2>
                  <div className={s.stock}>
                    <div
                      className={s.ring}
                      aria-hidden
                      style={{
                        background: list.length
                          ? "conic-gradient(var(--color-primary) " +
                            (100 * counts[1]) / list.length +
                            "%, #ff942e 0)"
                          : "var(--color-stroke)",
                      }}
                    />
                    <div>
                      <div className={s.stat}>
                        <i />
                        Active <span>{counts[1]}</span>
                      </div>
                      <div className={s.stat}>
                        <i />
                        Other <span>{list.length - counts[1]}</span>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}
            <section className={s.tableBox}>
              <div className={s.row}>
                <h2>Store overview</h2>
                {active ? (
                  <button className={s.primary} onClick={() => open("add")}>
                    Add Store
                  </button>
                ) : (
                  <small>Company inactive</small>
                )}
              </div>
              <div
                className={s.scroll}
                tabIndex={0}
                role="region"
                aria-label="Stores"
              >
                <table>
                  <thead>
                    <tr>
                      {[
                        "Store Name",
                        "Code",
                        "Location",
                        "State",
                        "Type",
                        "Status",
                        "Action",
                      ].map((name) => (
                        <th key={name}>{name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>{r.code}</td>
                        <td>{r.location}</td>
                        <td>{r.state}</td>
                        <td>{r.type}</td>
                        <td>{r.status}</td>
                        <td>
                          <button onClick={() => open(r)}>View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && (
                <p className="p-5">
                  {list.length ? "No matching stores." : "No stores yet."}
                </p>
              )}
            </section>
            {modal && (
              <Dialog
                title={modal === "add" ? "Add Store" : modal.name}
                close={() => open(null)}
              >
                {modal === "add" ? (
                  <SaveForm
                    label="Create store"
                    submit={async (form) => {
                      const data = values(form);
                      await save(path, "POST", {
                        ...data,
                        code: data.code.toUpperCase(),
                      });
                      open(null);
                      navigate(view);
                      reload();
                    }}
                  >
                    <Fields
                      names={["name", "code", "location", "state"]}
                      required={["name", "code", "location", "state"]}
                    />
                    <label>
                      Type
                      <select name="type">
                        {[
                          "WAREHOUSE",
                          "RETAIL",
                          "HEAD_OFFICE",
                          "FRANCHISE",
                        ].map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </select>
                    </label>
                    <Fields
                      names={[
                        "address",
                        "city",
                        "pincode",
                        "gst_number",
                        "contact_number",
                        "email",
                      ]}
                    />
                  </SaveForm>
                ) : (
                  <>
                    <p>
                      {modal.code} · {modal.status}
                    </p>
                    <p>
                      {[modal.address, modal.location, modal.city, modal.state]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    <p>
                      {modal.email} {modal.contact_number}
                    </p>
                    <button
                      className={s.primary}
                      onClick={() => {
                        choose(modal.id);
                        open(null);
                        navigate(2);
                      }}
                    >
                      Manage employees
                    </button>
                  </>
                )}
              </Dialog>
            )}
          </>
        );
      }}
    </Data>
  );
}
