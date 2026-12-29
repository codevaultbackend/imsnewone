import { useState } from "react";
import {
  UserPlus,
  UserPen,
  Plus,
  Trash2,
  Pencil,
  Box,
  Banknote,
  ScanLine,
  Check,
  X,
  LockKeyhole,
} from "lucide-react";
import {
  roles,
  money,
  purchases,
  orderValue,
  type Person,
  type DB,
  type Store,
} from "./demoData";
import {
  Cards,
  Field,
  GridTable,
  Modal,
  Tools,
  type Save,
  type Spec,
} from "@/components/workspace/AdminKit";
const specs: Spec[] = [
  ["code", "Employee Code"],
  ["name", "Employee Name"],
  ["email", "Email Address", "email"],
  ["phone", "Phone Number", "tel"],
  [
    "designation",
    "Designation",
    "text",
    ["Manager", "Executive", "Associate", "Supervisor", "Accountant"],
  ],
  [
    "department",
    "Department",
    "text",
    [...roles, "Operations", "Finance", "Administration"],
  ],
  ["joined", "Joining Date", "date"],
];
export function Staff({
  db,
  cid,
  move,
  save,
}: {
  db: DB;
  cid: string;
  move: (x: string) => void;
  save: Save;
}) {
  const [p, set] = useState<Person>(),
    [mode, M] = useState(""),
    [err, E] = useState("");
  const list = db.people.filter((x) => x.company === cid);
  const close = () => {
    M("");
    set(undefined);
    E("");
  };
  const edit = mode === "edit";
  function start() {
    set({
      id: crypto.randomUUID(),
      company: cid,
      store: "",
      code:
        "EMP-" +
        String(
          Math.max(
            0,
            ...db.people.map((x) => Number(x.code.split("-")[1]) || 0),
          ) + 1,
        ).padStart(3, "0"),
      name: "",
      phone: "",
      email: "",
      department: "",
      designation: "",
      joined: "",
      permissions: [],
    });
    M("new");
  }
  function commit(x: Person) {
    save(
      (d) => {
        if (edit) d.people[d.people.findIndex((a) => a.id === x.id)] = x;
        else d.people.push(x);
      },
      edit ? "Employee updated" : "Employee created",
    );
    close();
    if (cid !== x.company) move(x.company + "/employees");
  }
  return (
    <>
      <div className="between headStats">
        <div className="compact">
          <Cards data={[["Total employees", list.length]]} />
        </div>
        <button className="primary" onClick={start}>
          <Plus />
          New Employee
        </button>
      </div>
      <Tools
        filters={roles}
        placeholder="Search by employee name, code or store"
      >
        {(test) => (
          <GridTable
            headers={[
              "S. No.",
              "Employee name",
              "Company",
              "Store",
              "Permissions",
              "Action",
            ]}
            rows={list
              .filter((x) =>
                test(
                  [
                    x.name,
                    x.email,
                    x.code,
                    db.stores.find((y) => y.id === x.store)?.name,
                  ].join(" "),
                  x.permissions.join("|"),
                ),
              )
              .map((x, i) => [
                i + 1,
                x.name,
                db.companies.find((c) => c.id === cid)?.name,
                <button
                  key={x.id}
                  className="btn2 sm"
                  onClick={() => move(cid + "/store/" + x.store + "/overview")}
                >
                  {db.stores.find((s) => s.id === x.store)?.name}
                </button>,
                <div key={i} className="row">
                  {x.permissions.map((r) => {
                    const Icon = [Box, ScanLine, Banknote][roles.indexOf(r)];
                    return (
                      <span className="perm" key={r}>
                        {r}
                        <Icon />
                      </span>
                    );
                  })}
                </div>,
                <div key={i} className="row end">
                  <button
                    aria-label={"Edit " + x.name}
                    onClick={() => {
                      set(x);
                      M("edit");
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    aria-label={"Delete " + x.name}
                    className="danger"
                    onClick={() => {
                      set(x);
                      M("remove");
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>,
              ])}
          />
        )}
      </Tools>
      {p && (
        <Modal
          close={close}
          icon={edit ? <UserPen /> : <UserPlus />}
          title={
            edit
              ? "Edit Employee"
              : mode === "remove"
                ? "Delete Employee"
                : mode === "password"
                  ? "Create Password"
                  : "New Employee"
          }
        >
          {mode === "remove" ? (
            <>
              <p>Remove {p.name} from this company?</p>
              <footer>
                <button className="btn2" onClick={close}>
                  Cancel
                </button>
                <button
                  className="primary destructive"
                  onClick={() => {
                    save((d) => {
                      d.people = d.people.filter((a) => a.id !== p.id);
                    }, "Employee removed");
                    close();
                  }}
                >
                  Delete Employee
                </button>
              </footer>
            </>
          ) : mode === "password" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                if (fd.get("pw") !== fd.get("repeat"))
                  return E("Passwords do not match.");
                commit(p);
              }}
            >
              <p>
                Demo only. Use a sample password. It won’t be saved or sent.
              </p>
              <label>
                Password
                <input
                  name="pw"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder="At least 8 characters"
                />
              </label>
              <label>
                Confirm Password
                <input
                  name="repeat"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </label>
              {err && <p role="alert">{err}</p>}
              <footer>
                <button
                  type="button"
                  className="btn2"
                  onClick={() => {
                    M("new");
                    E("");
                  }}
                >
                  Back
                </button>
                <button className="primary">Create Employee</button>
              </footer>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!p.permissions.length)
                  return E("Select at least one permission.");
                if (!p.name.trim() || !p.code.trim())
                  return E("Enter an employee name and code.");
                if (
                  db.people.some(
                    (a) =>
                      a.id !== p.id &&
                      (a.email.toLowerCase() === p.email.trim().toLowerCase() ||
                        a.code.toLowerCase() === p.code.trim().toLowerCase()),
                  )
                )
                  return E("Employee code or email is already in use.");
                E("");
                if (edit) commit(p);
                else M("password");
              }}
            >
              <div className="formgrid">
                {edit ? (
                  <label>
                    Employee Name
                    <input readOnly value={p.name} />
                  </label>
                ) : (
                  <>
                    <label>
                      Select Company
                      <select
                        value={p.company}
                        onChange={(e) =>
                          set({ ...p, company: e.target.value, store: "" })
                        }
                      >
                        {db.companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Select Store
                      <select
                        required
                        value={p.store}
                        onChange={(e) => set({ ...p, store: e.target.value })}
                      >
                        <option value="">Select store</option>
                        {db.stores
                          .filter((x) => x.company === p.company)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  </>
                )}
                {specs
                  .filter(([k]) => !edit || k === "phone")
                  .map((s) => (
                    <Field
                      key={s[0]}
                      spec={s}
                      values={Object.fromEntries(
                        Object.entries(p).filter(
                          (entry): entry is [string, string] =>
                            typeof entry[1] === "string",
                        ),
                      )}
                      change={(k, v) => set({ ...p, [k]: v })}
                    />
                  ))}
              </div>
              <div>
                <div className="row">
                  Permissions{" "}
                  <span className="state blue">
                    {p.permissions.length} Selected
                  </span>
                </div>
                <div className="row perms">
                  {roles.map((x) => (
                    <button
                      type="button"
                      key={x}
                      aria-pressed={p.permissions.includes(x)}
                      className={p.permissions.includes(x) ? "primary" : "btn2"}
                      onClick={() =>
                        set({
                          ...p,
                          permissions: p.permissions.includes(x)
                            ? p.permissions.filter((r) => r !== x)
                            : [...p.permissions, x],
                        })
                      }
                    >
                      {x}
                    </button>
                  ))}
                </div>
              </div>
              {err && <p role="alert">{err}</p>}
              <footer>
                <button type="button" className="btn2" onClick={close}>
                  <X />
                  Cancel
                </button>
                <button className="primary">
                  {edit ? (
                    <>
                      <Check />
                      Update
                    </>
                  ) : (
                    <>
                      <LockKeyhole />
                      Save & Create Password
                    </>
                  )}
                </button>
              </footer>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
export function Suppliers({
  stores,
  move,
}: {
  stores: Store[];
  move: (x: string) => void;
}) {
  const all = stores.flatMap((s) =>
      purchases(s).map((o) => ({ ...o, store: s })),
    ),
    codes = [...new Set(all.map((o) => o.code))];
  return (
    <>
      <h1>Suppliers</h1>
      <Cards
        data={[
          ["Total Suppliers", codes.length],
          ["Total Invoices", all.length],
          ["Purchase Value", money(all.reduce((s, o) => s + orderValue(o), 0))],
        ]}
      />
      <Tools placeholder="Search supplier name or code">
        {(test) => (
          <GridTable
            headers={[
              "Supplier",
              "Vendor Code",
              "Total Invoices",
              "Purchase Value",
              "Store history",
            ]}
            rows={codes
              .filter((code) =>
                test(code + all.find((x) => x.code === code)?.supplier),
              )
              .map((code) => {
                const a = all.filter((o) => o.code === code);
                return [
                  a[0].supplier,
                  code,
                  a.length,
                  money(a.reduce((s, o) => s + orderValue(o), 0)),
                  <div key={code} className="row">
                    {stores
                      .filter((s) => a.some((x) => s.id === x.store.id))
                      .map((s) => (
                        <button
                          key={s.id}
                          className="link"
                          onClick={() =>
                            move(
                              s.company +
                                "/store/" +
                                s.id +
                                "/purchase/" +
                                code,
                            )
                          }
                        >
                          {s.city}
                        </button>
                      ))}
                  </div>,
                ];
              })}
          />
        )}
      </Tools>
    </>
  );
}
