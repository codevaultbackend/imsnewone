"use client";
import { useState } from "react";
import Dialog from "@/components/workspace/Dialog";
import { labels, modules } from "@/features/auth/routes";
import {
  employees,
  detail,
  staffPath,
  profilePath,
  createEmployeePath,
  permissionPath,
  save,
  values,
  passwordOk,
  type Employee,
  type Store,
} from "./management";
import { Data, Fields, SaveForm } from "./Data";
import { ui as s } from "@/components/workspace/ui";
function Permissions({ person }: { person?: Employee }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-medium">Module permissions</legend>
      {modules.map((key) => (
        <label
          key={key}
          className="flex items-center gap-3 min-h-10 cursor-pointer"
        >
          <input
            className="m-0 size-5 accent-primary"
            type="checkbox"
            name={key}
            defaultChecked={person?.permissions[key]}
          />
          {labels[key]}
        </label>
      ))}
    </fieldset>
  );
}
function switches(form: HTMLFormElement, person?: Employee) {
  const data = new FormData(form);
  return Object.fromEntries(
    modules
      .filter((k) => person?.permissions[k] !== data.has(k))
      .map((k) => [k, data.has(k)]),
  );
}
const names = [
  "name",
  "email",
  "phone",
  "designation",
  "department",
  "address",
  "joining_date",
  "date_of_birth",
  "aadhaar_last4",
  "pan_number",
];
function Editor({
  store,
  person,
  done,
}: {
  store: Store;
  person?: Employee;
  done: () => void;
}) {
  return (
    <SaveForm
      label={person ? "Update employee" : "Create employee"}
      submit={async (form) => {
        const raw = values(form);
        if (raw.pan_number) raw.pan_number = raw.pan_number.toUpperCase();
        if (person) {
          const data: Record<string, unknown> = {};
          for (const k of names) {
            const old = String(person[k as keyof Employee] ?? "");
            const before =
              k.endsWith("date") || k === "date_of_birth"
                ? old.slice(0, 10)
                : old;
            if ((raw[k] ?? "") !== before) data[k] = raw[k] ?? null;
          }
          if (new FormData(form).has("clearPan")) {
            if (raw.pan_number)
              throw Error("Choose either clear PAN or replace PAN.");
            data.pan_number = null;
          }
          const active = new FormData(form).has("active");
          if (active !== person.is_active) data.is_active = active;
          if (!Object.keys(data).length) throw Error("No fields changed.");
          await save(profilePath(store.id, person.id), "PATCH", data);
        } else {
          if (!raw.password || !passwordOk(raw.password))
            throw Error("Use 12 or more characters and at most 72 bytes.");
          const body = Object.fromEntries(
            [...names, "password"]
              .filter((k) => raw[k])
              .map((k) => [k, raw[k]]),
          );
          await save(createEmployeePath(store.company_id, store.id), "POST", {
            ...body,
            permissions: switches(form),
          });
        }
        done();
      }}
    >
      {person ? (
        <>
          <p>
            {person.employee_code} · PAN {person.pan_masked || "Not provided"}
          </p>
          <label className="flex items-center gap-3">
            <input
              name="active"
              type="checkbox"
              defaultChecked={person.is_active}
              className="m-0 size-5"
            />
            Active account
          </label>
          <small>
            Leave PAN blank to keep it. Enter only the last four Aadhaar digits.
          </small>
          {person.pan_masked && (
            <label className="flex items-center gap-3">
              <input type="checkbox" name="clearPan" className="m-0 size-5" />
              Clear existing PAN
            </label>
          )}
        </>
      ) : (
        <>
          <Fields names={["password"]} required={["password"]} />
          <small>
            At least 12 characters, up to 72 bytes. Only the last four digits of
            Aadhaar are accepted.
          </small>
        </>
      )}
      <Fields names={names} required={["name", "email"]} initial={person} />
      {!person && <Permissions />}
    </SaveForm>
  );
}
type Action =
  { kind: "permissions" | "details"; person: Employee } | "add" | null;
export default function Employees({
  store,
  active,
  query,
}: {
  store: Store;
  active: boolean;
  query: string;
}) {
  const [action, set] = useState<Action>(null);
  const [notice, notify] = useState("");
  function open(action: Action) {
    notify("");
    set(action);
  }
  return (
    <Data path={staffPath(store.id)} schema={employees}>
      {({ employees: list }, reload) => {
        const rows = list.filter(
          (x) =>
            x.branch_id === store.id &&
            [x.email, x.name, x.employee_code, x.designation]
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        );
        function done() {
          set(null);
          notify("Changes saved.");
          reload();
        }
        return (
          <section className={s.box}>
            <div className={s.row}>
              <h2>
                {store.name} · Employees ({rows.length})
              </h2>
              {active ? (
                <button className={s.primary} onClick={() => open("add")}>
                  Add Employee
                </button>
              ) : (
                <small>
                  Employee registration requires an active company and store.
                </small>
              )}
            </div>
            {notice && (
              <p role="status" className="text-success">
                {notice}
              </p>
            )}
            {!rows.length && <p>No employees found.</p>}
            {rows.map((x) => (
              <article className={s.line} key={x.id}>
                <div className="min-w-0">
                  <h3>{x.name}</h3>
                  <small>
                    {x.email} · {x.employee_code} ·{" "}
                    {x.is_active ? "Active" : "Inactive"}
                  </small>
                  <p>
                    {modules
                      .filter((k) => x.permissions[k])
                      .map((k) => labels[k])
                      .join(" · ") || "No modules assigned"}
                  </p>
                </div>
                <div className={s.buttons}>
                  <button
                    className={s.outline}
                    onClick={() => open({ kind: "details", person: x })}
                  >
                    View / Edit
                  </button>
                  <button
                    className={s.outline}
                    onClick={() => open({ kind: "permissions", person: x })}
                  >
                    Permissions
                  </button>
                </div>
              </article>
            ))}
            {action && (
              <Dialog
                title={action === "add" ? "Add Employee" : action.person.name}
                close={() => set(null)}
              >
                {action === "add" ? (
                  <Editor store={store} done={done} />
                ) : action.kind === "permissions" ? (
                  <SaveForm
                    label="Save permissions"
                    submit={async (form) => {
                      const permissions = switches(form, action.person);
                      if (!Object.keys(permissions).length)
                        throw Error("No permissions changed.");
                      await save(
                        permissionPath(store.id, action.person.id),
                        "PATCH",
                        { permissions },
                      );
                      done();
                    }}
                  >
                    <Permissions person={action.person} />
                  </SaveForm>
                ) : (
                  <Data
                    path={profilePath(store.id, action.person.id)}
                    schema={detail}
                  >
                    {({ employee }) =>
                      employee.id === action.person.id &&
                      employee.branch_id === store.id ? (
                        <Editor person={employee} store={store} done={done} />
                      ) : (
                        <p role="alert">Employee mismatch. Reload the list.</p>
                      )
                    }
                  </Data>
                )}
              </Dialog>
            )}
          </section>
        );
      }}
    </Data>
  );
}
