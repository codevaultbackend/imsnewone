"use client";

import { useState } from "react";

import Dialog from "@/components/workspace/Dialog";

import {
  labels,
  modules,
} from "@/features/auth/routes";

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

import {
  Data,
  Fields,
  SaveForm,
} from "./Data";

import s from "@/components/workspace/ui";

// ==========================================
// EMPLOYEE PERMISSION CHECKBOXES
// ==========================================

function Permissions({
  person,
}: {
  person?: Employee;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-medium">
        Module permissions
      </legend>

      {modules.map((key) => (
        <label
          key={key}
          className="flex min-h-10 cursor-pointer items-center gap-3"
        >
          <input
            className="m-0 size-5 accent-primary"
            type="checkbox"
            name={key}
            defaultChecked={
              person?.permissions[key]
            }
          />

          {labels[key]}
        </label>
      ))}
    </fieldset>
  );
}

// ==========================================
// PERMISSION PAYLOAD
// ==========================================

function switches(
  form: HTMLFormElement,
  person?: Employee,
) {
  const data = new FormData(form);

  return Object.fromEntries(
    modules
      .filter(
        (key) =>
          person?.permissions[key] !==
          data.has(key),
      )
      .map((key) => [
        key,
        data.has(key),
      ]),
  );
}

// ==========================================
// EMPLOYEE FORM FIELDS
// ==========================================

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

// ==========================================
// CREATE AND UPDATE EMPLOYEE
// ==========================================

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
      label={
        person
          ? "Update employee"
          : "Create employee"
      }
      submit={async (form) => {
        const raw = values(form);

        if (raw.pan_number) {
          raw.pan_number =
            raw.pan_number.toUpperCase();
        }

        // UPDATE EMPLOYEE

        if (person) {
          const data: Record<string, unknown> =
            {};

          for (const key of names) {
            const old = String(
              person[key as keyof Employee] ??
                "",
            );

            const before =
              key.endsWith("date") ||
              key === "date_of_birth"
                ? old.slice(0, 10)
                : old;

            if ((raw[key] ?? "") !== before) {
              data[key] = raw[key] ?? null;
            }
          }

          const formData = new FormData(form);

          if (formData.has("clearPan")) {
            if (raw.pan_number) {
              throw new Error(
                "Choose either clear PAN or replace PAN.",
              );
            }

            data.pan_number = null;
          }

          const active = formData.has("active");

          if (active !== person.is_active) {
            data.is_active = active;
          }

          if (!Object.keys(data).length) {
            throw new Error(
              "No fields changed.",
            );
          }

          await save(
            profilePath(
              store.id,
              person.id,
            ),
            "PATCH",
            data,
          );
        } else {
          // CREATE EMPLOYEE

          if (
            !raw.password ||
            !passwordOk(raw.password)
          ) {
            throw new Error(
              "Use 12 or more characters and at most 72 bytes.",
            );
          }

          const body = Object.fromEntries(
            [...names, "password"]
              .filter((key) => raw[key])
              .map((key) => [
                key,
                raw[key],
              ]),
          );

          await save(
            createEmployeePath(
              store.company_id,
              store.id,
            ),
            "POST",
            {
              ...body,

              permissions: switches(form),
            },
          );
        }

        done();
      }}
    >
      {person ? (
        <>
          <p>
            {person.employee_code} · PAN{" "}
            {person.pan_masked ||
              "Not provided"}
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
            Leave PAN blank to keep it. Enter
            only the last four Aadhaar digits.
          </small>

          {person.pan_masked && (
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                name="clearPan"
                className="m-0 size-5"
              />

              Clear existing PAN
            </label>
          )}
        </>
      ) : (
        <>
          <Fields
            names={["password"]}
            required={["password"]}
          />

          <small>
            At least 12 characters, up to 72
            bytes. Only the last four digits of
            Aadhaar are accepted.
          </small>
        </>
      )}

      <Fields
        names={names}
        required={["name", "email"]}
        initial={person}
      />

      {!person && <Permissions />}
    </SaveForm>
  );
}

// ==========================================
// ACTION TYPES
// ==========================================

type Action =
  | {
      kind: "permissions" | "details";
      person: Employee;
    }
  | "add"
  | null;

// ==========================================
// EMPLOYEE MANAGEMENT SCREEN
// ==========================================

export default function Employees({
  store,
  active,
  query,
}: {
  store: Store;
  active: boolean;
  query: string;
}) {
  const [action, setAction] =
    useState<Action>(null);

  const [notice, setNotice] = useState("");

  function open(action: Action) {
    setNotice("");
    setAction(action);
  }

  return (
    <Data
      path={staffPath(store.id)}
      schema={employees}
    >
      {({ employees: list }, reload) => {
        const rows = list.filter(
          (employee) =>
            employee.branch_id === store.id &&
            [
              employee.email,
              employee.name,
              employee.employee_code,
              employee.designation,
            ]
              .join(" ")
              .toLowerCase()
              .includes(
                query.trim().toLowerCase(),
              ),
        );

        function done() {
          setAction(null);

          setNotice("Changes saved.");

          reload();
        }

        return (
          <section className={s.box}>
            <div className={s.row}>
              <h2>
                {store.name} · Employees (
                {rows.length})
              </h2>

              {active ? (
                <button
                  className={s.primary}
                  onClick={() => open("add")}
                >
                  Add Employee
                </button>
              ) : (
                <small>
                  Employee registration requires
                  an active company and store.
                </small>
              )}
            </div>

            {notice && (
              <p
                role="status"
                className="text-success"
              >
                {notice}
              </p>
            )}

            {!rows.length && (
              <p>No employees found.</p>
            )}

            {rows.map((employee) => (
              <article
                className={s.line}
                key={employee.id}
              >
                <div className="min-w-0">
                  <h3>{employee.name}</h3>

                  <small>
                    {employee.email} ·{" "}
                    {employee.employee_code} ·{" "}
                    {employee.is_active
                      ? "Active"
                      : "Inactive"}
                  </small>

                  <p>
                    {modules
                      .filter(
                        (key) =>
                          employee.permissions[
                            key
                          ],
                      )
                      .map(
                        (key) => labels[key],
                      )
                      .join(" · ") ||
                      "No modules assigned"}
                  </p>
                </div>

                <div className={s.buttons}>
                  <button
                    className={s.outline}
                    onClick={() =>
                      open({
                        kind: "details",
                        person: employee,
                      })
                    }
                  >
                    View / Edit
                  </button>

                  <button
                    className={s.outline}
                    onClick={() =>
                      open({
                        kind: "permissions",
                        person: employee,
                      })
                    }
                  >
                    Permissions
                  </button>
                </div>
              </article>
            ))}

            {action && (
              <Dialog
                title={
                  action === "add"
                    ? "Add Employee"
                    : action.person.name
                }
                close={() => setAction(null)}
              >
                {action === "add" ? (
                  <Editor
                    store={store}
                    done={done}
                  />
                ) : action.kind ===
                  "permissions" ? (
                  <SaveForm
                    label="Save permissions"
                    submit={async (form) => {
                      const permissions =
                        switches(
                          form,
                          action.person,
                        );

                      if (
                        !Object.keys(
                          permissions,
                        ).length
                      ) {
                        throw new Error(
                          "No permissions changed.",
                        );
                      }

                      await save(
                        permissionPath(
                          store.id,
                          action.person.id,
                        ),
                        "PATCH",
                        {
                          permissions,
                        },
                      );

                      done();
                    }}
                  >
                    <Permissions
                      person={action.person}
                    />
                  </SaveForm>
                ) : (
                  <Data
                    path={profilePath(
                      store.id,
                      action.person.id,
                    )}
                    schema={detail}
                  >
                    {({ employee }) =>
                      employee.id ===
                        action.person.id &&
                      employee.branch_id ===
                        store.id ? (
                        <Editor
                          person={employee}
                          store={store}
                          done={done}
                        />
                      ) : (
                        <p role="alert">
                          Employee mismatch.
                          Reload the list.
                        </p>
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