"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import {
  Banknote,
  Box,
  ListFilter,
  Pencil,
  Plus,
  ShoppingBag,
  UserRoundX,
  UserRoundCheck,
  UserRoundPlus,
  LockKeyhole,
  X,
} from "lucide-react";

import {
  Cards,
  GridTable,
  Modal,
  SearchBox,
} from "@/components/workspace/AdminKit";

import {
  protectedRequest,
} from "@/features/auth/session";

import {
  labels,
  modules,
} from "@/features/auth/routes";

import {
  companies,
  companyPath,
  stores,
  storePath,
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

// =====================================================
// INLINE CSS
// =====================================================

const fieldStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 3,
  fontSize: 12,
  lineHeight: "16px",
  fontWeight: 500,
  minWidth: 0,
};

const inputStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  height: 31,
  margin: 0,
  border: "1px solid var(--line, #e4e5e7)",
  borderRadius: 7,
  padding: "0 10px",
  fontSize: 12,
  fontWeight: 400,
  color: "inherit",
  background: "var(--bg, #fff)",
};

const fullStyle: CSSProperties = {
  gridColumn: "1 / -1",
};

const footerButtonStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 7,
  minHeight: 34,
  padding: "6px 12px",
  borderRadius: 7,
  border: "1px solid var(--line, #e4e5e7)",
  fontSize: 12,
  fontWeight: 500,
};

// =====================================================
// PERMISSIONS CHECKBOXES
// =====================================================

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
            defaultChecked={person?.permissions[key]}
          />

          {labels[key]}
        </label>
      ))}

    </fieldset>
  );
}

// =====================================================
// PERMISSION PAYLOAD
// =====================================================

function switches(
  form: HTMLFormElement,
  person?: Employee,
) {
  const data = new FormData(form);

  return Object.fromEntries(
    modules
      .filter(
        (key) =>
          person?.permissions[key] !== data.has(key),
      )
      .map((key) => [
        key,
        data.has(key),
      ]),
  );
}

// =====================================================
// EMPLOYEE FORM FIELDS
// =====================================================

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

// =====================================================
// EDIT EMPLOYEE FORM
// =====================================================

// =====================================================
// EDIT EMPLOYEE MODAL
// PHONE + PERMISSIONS + PASSWORD
// =====================================================

function Editor({
  store,
  person,
  done,
}: {
  store: Store;
  person: Employee;
  done: () => void;
}) {

  // EXISTING EMPLOYEE PERMISSIONS

  const [selected, setSelected] = useState({

    inventory: person.permissions.inventory,

    purchase: person.permissions.purchase,

    sales: person.permissions.sales,

  });

  return (

    <SaveForm

      label="Update Employee"

      submit={async (form) => {

        const data = new FormData(form);

        const phone = String(
          data.get("phone") ?? "",
        ).trim();

        const password = String(
          data.get("password") ?? "",
        );

        const confirmPassword = String(
          data.get("confirmPassword") ?? "",
        );

        const updates: Record<string, unknown> = {};

        // =============================================
        // UPDATE PHONE NUMBER
        // =============================================

        if (
          phone !== (person.phone ?? "")
        ) {

          if (phone.length > 20) {

            throw new Error(
              "Phone number is too long.",
            );

          }

          updates.phone = phone || null;

        }

        // =============================================
        // UPDATE PERMISSIONS
        // =============================================

        const permissionChanges = switches(
          form,
          person,
        );

        if (
          Object.keys(permissionChanges).length
        ) {

          updates.permissions =
            permissionChanges;

        }

        // =============================================
        // UPDATE PASSWORD
        // =============================================

        if (password || confirmPassword) {

          if (
            !password.trim() ||
            !passwordOk(password)
          ) {

            throw new Error(
              "Use at least 12 characters and at most 72 bytes.",
            );

          }

          if (
            password !== confirmPassword
          ) {

            throw new Error(
              "Passwords do not match.",
            );

          }

          updates.password = password;

        }

        // CHECK WHETHER SOMETHING CHANGED

        if (
          !Object.keys(updates).length
        ) {

          throw new Error(
            "No changes to save.",
          );

        }

        // =============================================
        // UPDATE EMPLOYEE API
        // =============================================

        await save(

          profilePath(
            store.id,
            person.id,
          ),

          "PATCH",

          updates,

        );

        done();

      }}

    >

      <div

        style={{
          display: "grid",
          gap: 16,
        }}

      >

        {/* EMPLOYEE NAME — DISPLAY ONLY */}

        <p

          style={{
            fontWeight: 500,
            fontSize: 14,
          }}

        >

          {person.name}

        </p>

        {/* ===========================================
            PHONE NUMBER
        =========================================== */}

        <label style={fieldStyle}>

          Phone Number

          <input

            style={{
              ...inputStyle,
              height: 40,
            }}

            name="phone"

            type="tel"

            defaultValue={
              person.phone ?? ""
            }

            placeholder="Enter phone number"

            maxLength={20}

          />

        </label>

        {/* ===========================================
            PERMISSIONS
        =========================================== */}

        <fieldset

          style={{
            minWidth: 0,
            margin: 0,
            padding: 0,
            border: 0,
          }}

        >

          <legend

            style={{
              fontSize: 14,
              fontWeight: 500,
              marginBottom: 8,
            }}

          >

            Permissions

            <span

              style={{
                marginLeft: 12,
                padding: "4px 9px",
                borderRadius: 12,
                fontSize: 11,

                background:
                  "var(--tint, #edf5fc)",

                color:
                  "var(--blue, #0b59a5)",
              }}

            >

              {
                Object.values(selected)
                  .filter(Boolean)
                  .length
              } Selected

            </span>

          </legend>

          <div

            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
            }}

          >

            {(
              [
                "inventory",
                "purchase",
                "sales",
              ] as const
            ).map((key) => (

              <div key={key}>

                {selected[key] && (

                  <input

                    type="hidden"

                    name={key}

                    value="on"

                  />

                )}

                <button

                  type="button"

                  aria-pressed={
                    selected[key]
                  }

                  style={{

                    ...footerButtonStyle,

                    minHeight: 38,

                    padding: "8px 15px",

                    background: selected[key]

                      ? "var(--accent, #0b59a5)"

                      : "var(--bg, #fff)",

                    color: selected[key]

                      ? "#fff"

                      : "inherit",

                    borderColor: selected[key]

                      ? "transparent"

                      : "var(--line, #e4e5e7)",

                  }}

                  onClick={() =>

                    setSelected((prev) => ({

                      ...prev,

                      [key]: !prev[key],

                    }))

                  }

                >

                  {labels[key]}

                </button>

              </div>

            ))}

          </div>

        </fieldset>

        {/* ===========================================
            PASSWORD FIELDS
        =========================================== */}

        <div

          style={{

            display: "grid",

            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",

            gap: 14,

          }}

        >

          {/* NEW PASSWORD */}

          <label style={fieldStyle}>

            New Password

            <input

              style={{
                ...inputStyle,
                height: 40,
              }}

              name="password"

              type="password"

              minLength={12}

              maxLength={72}

              placeholder="Enter new password"

              autoComplete="new-password"

            />

          </label>

          {/* CONFIRM PASSWORD */}

          <label style={fieldStyle}>

            Confirm Password

            <input

              style={{
                ...inputStyle,
                height: 40,
              }}

              name="confirmPassword"

              type="password"

              minLength={12}

              maxLength={72}

              placeholder="Confirm password"

              autoComplete="new-password"

            />

          </label>

        </div>

        <small>

          Leave both password fields blank to keep
          the existing password. Resetting it requires
          the employee to log in again.

        </small>

      </div>

    </SaveForm>

  );

}

// =====================================================
// NEW EMPLOYEE — COMPACT POPUP
// =====================================================

function NewEmployeeModal({
  companyName,
  list,
  store,
  changeStore,
  close,
  done,
}: {
  companyName: string;
  list: Store[];
  store: Store;
  changeStore: (id: string) => void;
  close: () => void;
  done: () => void;
}) {

  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState({
    inventory: false,
    purchase: false,
    sales: false,
  });

  // OPEN MODAL

  useEffect(() => {

    const element = dialog.current!;

    element.showModal();

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      element.close();

      document.body.style.overflow =
        previousOverflow;
    };

  }, []);

  function dismiss() {
    if (!lock.current) close();
  }

  return (

    <dialog

      ref={dialog}

      className="pop"

      aria-labelledby={title}

      style={{
        width: "min(650px, calc(100% - 24px))",
        maxWidth: "none",
        maxHeight: "calc(100dvh - 24px)",
        margin: "auto",
        padding: 0,
        borderRadius: 16,
        overflow: "auto",
      }}

      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}

      onClick={(e) => {
        if (e.target === e.currentTarget) {
          dismiss();
        }
      }}

    >

      {/* MODAL HEADER */}

      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "18px 22px",
          gap: 12,
        }}
      >

        <h2
          id={title}
          style={{
            fontSize: 20,
            fontWeight: 500,
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <UserRoundPlus />
          New Employee
        </h2>

        <button
          type="button"
          aria-label="Close"
          disabled={busy}
          onClick={dismiss}
        >
          <X />
        </button>

      </header>

      {/* CREATE EMPLOYEE FORM */}

      <form

        method="post"

        style={{
          display: "block",
          margin: 0,
        }}

        onSubmit={async (e) => {

          e.preventDefault();

          if (lock.current) return;

          lock.current = true;

          setBusy(true);
          setError("");

          try {

            const form = e.currentTarget;
            const raw = values(form);

            if (!raw.name || !raw.email) {
              throw new Error(
                "Name and email are required.",
              );
            }

            if (
              !raw.password ||
              !passwordOk(raw.password)
            ) {
              throw new Error(
                "Password must have at least 12 characters and maximum 72 bytes.",
              );
            }

            if (
              raw.password !==
              new FormData(form).get("confirmPassword")
            ) {
              throw new Error(
                "Passwords do not match.",
              );
            }

            // ONLY REQUIRED FORM FIELDS

            const createFields = [
              "name",
              "email",
              "phone",
              "designation",
              "department",
              "joining_date",
              "password",
            ];

            const body = Object.fromEntries(

              createFields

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

            done();

          } catch (e) {

            setError(
              e instanceof Error
                ? e.message
                : "Could not create employee.",
            );

          } finally {

            lock.current = false;
            setBusy(false);

          }

        }}

      >

        {/* TWO COLUMN FORM GRID */}

        <fieldset

          disabled={busy}

          style={{
            display: "grid",

            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",

            gap: "14px 20px",

            padding: "0 22px 20px",

            border: 0,

            minWidth: 0,

            margin: 0,
          }}

        >

          {/* SELECT COMPANY */}

          <label style={fieldStyle}>

            Select Company

            <input

              style={{
                ...inputStyle,
                height: 38,
                background: "var(--soft, #f7f7f8)",
                color: "var(--muted, #71757a)",
              }}

              value={companyName}

              readOnly

            />

          </label>

          {/* SELECT STORE */}

          <label style={fieldStyle}>

            Select Store *

            <select

              style={{
                ...inputStyle,
                height: 38,
              }}

              value={store.id}

              required

              onChange={(e) =>
                changeStore(e.target.value)
              }

            >

              {list.map((s) => (

                <option
                  key={s.id}
                  value={s.id}
                >
                  {s.name}
                </option>

              ))}

            </select>

          </label>

          {/* EMPLOYEE CODE */}

          <label style={fieldStyle}>

            Employee Code

            <input

              style={{
                ...inputStyle,
                height: 38,
                background: "var(--soft, #f7f7f8)",
                color: "var(--muted, #71757a)",
              }}

              value="Auto-generated"

              readOnly

            />

          </label>

          {/* EMPLOYEE NAME */}

          <label style={fieldStyle}>

            Employee Name *

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              name="name"

              placeholder="Enter employee name"

              required

              maxLength={256}

              autoComplete="off"

            />

          </label>

          {/* EMAIL ADDRESS */}

          <label style={fieldStyle}>

            Email Address *

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              type="email"

              name="email"

              placeholder="Enter email address"

              required

              maxLength={256}

              autoComplete="off"

            />

          </label>

          {/* PHONE NUMBER */}

          <label style={fieldStyle}>

            Phone Number

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              type="tel"

              name="phone"

              placeholder="Enter phone number"

              maxLength={20}

              autoComplete="off"

            />

          </label>

          {/* DESIGNATION */}

          <label style={fieldStyle}>

            Designation

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              name="designation"

              placeholder="Enter designation"

              maxLength={255}

            />

          </label>

          {/* DEPARTMENT */}

          <label style={fieldStyle}>

            Department

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              name="department"

              placeholder="Enter department"

              maxLength={255}

            />

          </label>

          {/* JOINING DATE */}

          <label
            style={{
              ...fieldStyle,
              gridColumn: "1 / -1",
            }}
          >

            Joining Date

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              type="date"

              name="joining_date"

            />

          </label>

          {/* PERMISSIONS */}

          <fieldset

            style={{
              gridColumn: "1 / -1",
              padding: 0,
              margin: 0,
              border: 0,
            }}

          >

            <legend

              style={{
                fontSize: 14,
                fontWeight: 500,
                marginBottom: 8,
              }}

            >

              Permissions

              <span

                style={{
                  marginLeft: 12,
                  padding: "4px 9px",
                  borderRadius: 12,
                  fontSize: 11,
                  background: "var(--tint, #edf5fc)",
                  color: "var(--blue, #0b59a5)",
                }}

              >

                {
                  Object.values(selected)
                    .filter(Boolean)
                    .length
                } Selected

              </span>

            </legend>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
              }}
            >

              {(
                ["inventory", "purchase", "sales"] as const
              ).map((key) => (

                <div key={key}>

                  {selected[key] && (

                    <input
                      type="hidden"
                      name={key}
                      value="on"
                    />

                  )}

                  <button

                    type="button"

                    aria-pressed={selected[key]}

                    style={{
                      ...footerButtonStyle,

                      minHeight: 36,

                      padding: "8px 15px",

                      background: selected[key]
                        ? "var(--accent, #0b59a5)"
                        : "var(--bg, #fff)",

                      color: selected[key]
                        ? "#ffffff"
                        : "inherit",

                      borderColor: selected[key]
                        ? "transparent"
                        : "var(--line, #e4e5e7)",
                    }}

                    onClick={() =>

                      setSelected((prev) => ({

                        ...prev,

                        [key]: !prev[key],

                      }))

                    }

                  >

                    {labels[key]}

                  </button>

                </div>

              ))}

            </div>

          </fieldset>

          {/* CREATE PASSWORD */}

          <label style={fieldStyle}>

            Create Password *

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              type="password"

              name="password"

              placeholder="Enter password"

              required

              minLength={12}

              maxLength={72}

              autoComplete="new-password"

            />

          </label>

          {/* CONFIRM PASSWORD */}

          <label style={fieldStyle}>

            Confirm Password *

            <input

              style={{
                ...inputStyle,
                height: 38,
              }}

              type="password"

              name="confirmPassword"

              placeholder="Confirm password"

              required

              minLength={12}

              maxLength={72}

              autoComplete="new-password"

            />

          </label>

          <small
            style={{
              gridColumn: "1 / -1",
              fontSize: 11,
              color: "var(--muted, #71757a)",
            }}
          >
            Password must contain at least 12 characters
            and at most 72 bytes.
          </small>

        </fieldset>

        {/* ERROR MESSAGE */}

        {error && (

          <p
            role="alert"
            style={{
              color: "#d33138",
              fontSize: 12,
              padding: "0 22px 12px",
              margin: 0,
            }}
          >

            {error}

          </p>

        )}

        {/* FOOTER */}

        <div

          style={{
            position: "sticky",
            bottom: 0,

            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",

            padding: "16px 22px",

            borderTop:
              "1px solid var(--line, #e4e5e7)",

            background: "var(--bg, #fff)",

            gap: 12,
          }}

        >

          <button

            type="button"

            disabled={busy}

            onClick={dismiss}

            style={{
              ...footerButtonStyle,
              minHeight: 38,
            }}

          >

            <X />

            Cancel

          </button>

          <button

            type="submit"

            disabled={busy}

            style={{
              ...footerButtonStyle,
              minHeight: 38,
              background: "var(--accent, #0b59a5)",
              color: "#ffffff",
              borderColor: "transparent",
            }}

          >

            <LockKeyhole />

            {busy
              ? "Saving..."
              : "Save & Create Password"}

          </button>

        </div>

      </form>

    </dialog>

  );

}

// =====================================================
// EMPLOYEE ACTION TYPES
// =====================================================

type Action =
  | {
      kind: "add";
    }
  | {
      kind: "details" | "permissions" | "status";
      person: Employee;
    }
  | null;

const icons = {
  inventory: Box,
  sales: Banknote,
  purchase: ShoppingBag,
};

const permissionOrder = [
  "inventory",
  "sales",
  "purchase",
] as const;

type LoadResult = {
  key: string;
  version: number;
  rows?: Employee[];
  error?: string;
};

// =====================================================
// EMPLOYEE DIRECTORY
// =====================================================

function Directory({
  companyName,
  list,
  active,
  query,
}: {
  companyName: string;
  list: Store[];
  active: boolean;
  query: string;
}) {

  const [search, setSearch] = useState("");

  const [storeFilter, setStoreFilter] =
    useState("");

  const [status, setStatus] =
    useState("");

  const [permission, setPermission] =
    useState("");

  const [showFilters, setShowFilters] =
    useState(false);

  const [showAll, setShowAll] =
    useState(false);

  const [action, setAction] =
    useState<Action>(null);

  const [addStoreId, chooseAddStore] =
    useState("");

  const [notice, setNotice] =
    useState("");

  const [version, setVersion] =
    useState(0);

  const [result, setResult] =
    useState<LoadResult>();

  const key = list

    .map((s) => s.id)

    .sort((a, b) => a - b)

    .join(",");

  // ===================================================
  // GET COMPANY EMPLOYEES
  // ===================================================

  useEffect(() => {

    const controller = new AbortController();

    async function load() {

      try {

        const ids = key
          ? key.split(",").map(Number)
          : [];

        const rows: Employee[] = [];

        for (
          let i = 0;
          i < ids.length;
          i += 5
        ) {

          const batch = await Promise.all(

            ids.slice(i, i + 5).map(

              async (branchId) => {

                const raw =
                  await protectedRequest(
                    staffPath(branchId),
                    {
                      signal: controller.signal,
                    },
                  );

                const parsed =
                  employees.safeParse(raw);

                if (!parsed.success) {

                  throw new Error(
                    "Unexpected employee response.",
                  );

                }

                if (

                  parsed.data.employees.some(
                    (e) => e.branch_id !== branchId,
                  )

                ) {

                  throw new Error(
                    "Employee belongs to another store.",
                  );

                }

                return parsed.data.employees;

              },

            ),

          );

          rows.push(...batch.flat());

        }

        if (!controller.signal.aborted) {

          setResult({
            key,
            version,
            rows,
          });

        }

      } catch (e) {

        if (!controller.signal.aborted) {

          setResult({

            key,

            version,

            error:
              e instanceof Error
                ? e.message
                : "Could not load employees.",

          });

        }

      }

    }

    void load();

    return () => controller.abort();

  }, [key, version]);

  const loaded =
    result?.key === key &&
    result.version === version
      ? result
      : undefined;

  const all = loaded?.rows ?? [];

  const storeMap = new Map(
    list.map((s) => [s.id, s]),
  );

  // ===================================================
  // EMPLOYEE FILTERS
  // ===================================================

  const filtered = all.filter((e) => {

    const store = storeMap.get(e.branch_id);

    const haystack = [

      e.name,

      e.email,

      e.employee_code,

      e.designation,

      companyName,

      store?.name,

      store?.code,

    ]

      .join(" ")

      .toLowerCase();

    return (

      haystack.includes(
        search.trim().toLowerCase(),
      ) &&

      haystack.includes(
        query.trim().toLowerCase(),
      ) &&

      (
        !storeFilter ||
        String(e.branch_id) === storeFilter
      ) &&

      (
        !status ||
        e.is_active === (status === "active")
      ) &&

      (
        !permission ||
        modules.some(
          (m) =>
            m === permission &&
            e.permissions[m],
        )
      )

    );

  });

  const visible = showAll
    ? filtered
    : filtered.slice(0, 10);

  const activeStores = active
    ? list.filter(
        (s) => s.status === "ACTIVE",
      )
    : [];

  const addStore =
    activeStores.find(
      (s) => String(s.id) === addStoreId,
    ) || activeStores[0];

  const actionStore =
    action && action.kind !== "add"
      ? storeMap.get(action.person.branch_id)
      : undefined;

  function open(next: Action) {

    setNotice("");

    setAction(next);

  }

  function done() {

    setAction(null);

    setNotice(
      "Changes saved successfully.",
    );

    setVersion((v) => v + 1);

  }

  function resetFilters() {

    setSearch("");

    setStoreFilter("");

    setStatus("");

    setPermission("");

  }

  // ===================================================
  // EMPLOYEE MANAGEMENT SCREEN
  // ===================================================

  return (

    <section

      className="listing"

      aria-label="Employee Management"

    >

      {/* TOTAL EMPLOYEES AND ADD BUTTON */}

      <div

        className="between headStats"

        style={{
          alignItems: "flex-start",
        }}

      >

        <div className="compact">

          <Cards
            data={[
              [
                "Total Employees",
                loaded?.rows
                  ? all.length
                  : "—",
              ],
            ]}
          />

        </div>

        <button

          className="primary"

          disabled={!activeStores.length}

          onClick={() => {

            chooseAddStore(

              activeStores.find(
                (s) =>
                  String(s.id) === storeFilter,
              )?.id.toString() || "",

            );

            open({
              kind: "add",
            });

          }}

        >

          <Plus />

          New Employee

        </button>

      </div>

      {!activeStores.length && (

        <small>
          Employee creation requires an active
          company and store.
        </small>

      )}

      {/* SEARCH BAR AND FILTER BUTTONS */}

      <div className="between tools">

        <SearchBox

          value={search}

          set={setSearch}

          placeholder="Search employee, store code or name"

        />

        <div className="row">

          <button

            className={
              "btn2 " +
              (showFilters ? "selected" : "")
            }

            aria-expanded={showFilters}

            onClick={() =>
              setShowFilters(!showFilters)
            }

          >

            Filters

            <ListFilter />

          </button>

          <button

            className="btn2"

            onClick={() =>
              setShowAll(!showAll)
            }

          >

            {showAll
              ? "Show Less"
              : "View All Listed Items"}

          </button>

        </div>

      </div>

      {/* FILTER PANEL */}

      {showFilters && (

        <div
          className="box row"
          style={{
            padding: 16,
          }}
        >

          <label
            style={{
              flex: "1 1 160px",
            }}
          >

            Store

            <select

              value={storeFilter}

              onChange={(e) =>
                setStoreFilter(e.target.value)
              }

            >

              <option value="">
                All Stores
              </option>

              {list.map((s) => (

                <option
                  key={s.id}
                  value={s.id}
                >

                  {s.name}

                </option>

              ))}

            </select>

          </label>

          <label
            style={{
              flex: "1 1 150px",
            }}
          >

            Status

            <select

              value={status}

              onChange={(e) =>
                setStatus(e.target.value)
              }

            >

              <option value="">All</option>

              <option value="active">
                Active
              </option>

              <option value="inactive">
                Inactive
              </option>

            </select>

          </label>

          <label
            style={{
              flex: "1 1 150px",
            }}
          >

            Permission

            <select

              value={permission}

              onChange={(e) =>
                setPermission(e.target.value)
              }

            >

              <option value="">All</option>

              {permissionOrder.map((p) => (

                <option
                  key={p}
                  value={p}
                >

                  {labels[p]}

                </option>

              ))}

            </select>

          </label>

          <button

            className="btn2"

            onClick={resetFilters}

          >

            Clear Filters

          </button>

        </div>

      )}

      {notice && (

        <p

          role="status"

          style={{
            color: "#178447",
          }}

        >

          {notice}

        </p>

      )}

      {/* EMPLOYEE DATA TABLE */}

      {!loaded ? (

        <p role="status">
          Loading employees…
        </p>

      ) : loaded.error ? (

        <div
          role="alert"
          className="row"
        >

          {loaded.error}

          <button

            className="btn2"

            onClick={() =>
              setVersion((v) => v + 1)
            }

          >

            Retry

          </button>

        </div>

      ) : (

        <>

          <GridTable

            headers={[

              "S. No.",

              "Employee name",

              "Company",

              "Store",

              "Permissions",

              "Action",

            ]}

            rows={visible.map((employee, index) => [

              index + 1,

              <div key="name">

                {employee.name}

                {!employee.is_active && (
                  <small>Inactive</small>
                )}

              </div>,

              companyName,

              <span
                className="btn2 sm"
                key="store"
              >

                {storeMap.get(
                  employee.branch_id,
                )?.name || "—"}

              </span>,

              <div
                className="row"
                key="permissions"
              >

                {permissionOrder

                  .filter(
                    (p) => employee.permissions[p],
                  )

                  .map((p) => {

                    const Icon = icons[p];

                    return (

                      <button

                        className="perm"

                        key={p}

                        title={
                          "Edit permissions for " +
                          employee.name
                        }

                        onClick={() =>

                          open({

                            kind: "permissions",

                            person: employee,

                          })

                        }

                      >

                        {labels[p]}

                        <Icon />

                      </button>

                    );

                  })}

                {!modules.some(
                  (p) => employee.permissions[p],
                ) && (

                  <button

                    className="perm"

                    onClick={() =>

                      open({
                        kind: "permissions",
                        person: employee,
                      })

                    }

                  >

                    Assign permissions

                  </button>

                )}

              </div>,

              <div

                key="actions"

                className="row"

                style={{
                  gap: 6,
                  flexWrap: "nowrap",
                }}

              >

                {/* EDIT EMPLOYEE */}

                <button

                  aria-label={
                    "Edit " + employee.name
                  }

                  title="Edit Employee"

                  style={{
                    padding: 8,
                  }}

                  onClick={() =>

                    open({

                      kind: "details",

                      person: employee,

                    })

                  }

                >

                  <Pencil />

                </button>

                {/* ACTIVATE / DEACTIVATE */}

                <button

                  className={
                    employee.is_active
                      ? "danger"
                      : "link"
                  }

                  style={{
                    padding: 8,
                  }}

                  disabled={

                    !employee.is_active &&

                    (
                      !active ||

                      storeMap.get(
                        employee.branch_id,
                      )?.status !== "ACTIVE"
                    )

                  }

                  aria-label={

                    (
                      employee.is_active
                        ? "Deactivate "
                        : "Activate "
                    ) + employee.name

                  }

                  title={
                    employee.is_active
                      ? "Deactivate Employee"
                      : "Activate Employee"
                  }

                  onClick={() =>

                    open({

                      kind: "status",

                      person: employee,

                    })

                  }

                >

                  {employee.is_active
                    ? <UserRoundX />
                    : <UserRoundCheck />}

                </button>

              </div>,

            ])}

          />

          <small>

            Showing {visible.length} of{" "}
            {filtered.length} employees

          </small>

        </>

      )}

      {/* =============================================
          NEW EMPLOYEE POPUP
      ============================================= */}

      {action?.kind === "add" && addStore && (

        <NewEmployeeModal

          companyName={companyName}

          list={activeStores}

          store={addStore}

          changeStore={chooseAddStore}

          close={() => setAction(null)}

          done={done}

        />

      )}

      {/* =============================================
          EMPLOYEE EDIT AND PERMISSIONS POPUP
      ============================================= */}

      {action &&
        action.kind !== "add" &&
        actionStore && (

          <Modal

            title={

              action.kind === "permissions"

                ? "Edit Permissions"

                : action.kind === "status"

                  ? (
                      action.person.is_active
                        ? "Deactivate Employee"
                        : "Activate Employee"
                    )

                  : "Edit Employee"

            }

            close={() => setAction(null)}

          >

            {action.kind === "permissions" ? (

              <SaveForm

                label="Update Permissions"

                submit={async (form) => {

                  const permissions = switches(
                    form,
                    action.person,
                  );

                  if (
                    !Object.keys(permissions).length
                  ) {

                    throw new Error(
                      "No permissions changed.",
                    );

                  }

                  await save(

                    permissionPath(
                      actionStore.id,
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

                <p>
                  {action.person.name}
                </p>

                <Permissions
                  person={action.person}
                />

              </SaveForm>

            ) : action.kind === "status" ? (

              <SaveForm

                label={
                  action.person.is_active
                    ? "Confirm Deactivation"
                    : "Confirm Activation"
                }

                submit={async () => {

                  await save(

                    profilePath(
                      actionStore.id,
                      action.person.id,
                    ),

                    "PATCH",

                    {
                      is_active:
                        !action.person.is_active,
                    },

                  );

                  done();

                }}

              >

                <p>

                  {action.person.is_active
                    ? "Deactivate"
                    : "Activate"}{" "}

                  {action.person.name}?

                </p>

                <small>
                  The employee record will not
                  be deleted.
                </small>

              </SaveForm>

            ) : (

              <Data

                path={profilePath(
                  actionStore.id,
                  action.person.id,
                )}

                schema={detail}

              >

                {({ employee }) =>

                  employee.id === action.person.id &&

                  employee.branch_id === actionStore.id

                    ? (

                      <Editor

                        person={employee}

                        store={actionStore}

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

          </Modal>

      )}

    </section>

  );

}

// =====================================================
// COMPANY-WISE EMPLOYEES
// =====================================================

export function CompanyEmployees({
  companyId,
  companyName,
  active,
  query,
}: {
  companyId: number;
  companyName: string;
  active: boolean;
  query: string;
}) {

  return (

    <Data

      path={storePath(companyId)}

      schema={stores}

    >

      {({ stores: all }) => (

        <Directory

          key={companyId}

          companyName={companyName}

          list={all.filter(
            (s) =>
              s.company_id === companyId,
          )}

          active={active}

          query={query}

        />

      )}

    </Data>

  );

}

// =====================================================
// SINGLE STORE EMPLOYEES
// =====================================================

export default function Employees({
  store,
  active,
  query,
}: {
  store: Store;
  active: boolean;
  query: string;
}) {

  return (

    <Data

      path={companyPath()}

      schema={companies}

    >

      {({ companies: all }) => {

        const company = all.find(
          (c) => c.id === store.company_id,
        );

        if (!company) {

          return (

            <p role="alert">
              Company unavailable.
            </p>

          );

        }

        return (

          <Directory

            key={store.id}

            companyName={company.company_name}

            list={[store]}

            active={
              active &&
              company.status === "ACTIVE"
            }

            query={query}

          />

        );

      }}

    </Data>

  );

}