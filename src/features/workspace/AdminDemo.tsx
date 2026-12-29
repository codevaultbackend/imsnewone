"use client";

import {
  useState,
  useEffect,
  useSyncExternalStore,
  useRef,
} from "react";

import { useRouter } from "next/navigation";

import {
  Menu,
  Sun,
  Moon,
  Mail,
  Phone,
  Pencil,
  Eye,
  Plus,
  ChevronRight,
  Check,
  UserRound,
} from "lucide-react";

import AdminSidebar, {
  CompanyLogo as Logo,
  companyNavigation,
  storeNavigation,
} from "@/components/workspace/AdminSidebar";

import { demoAccess } from "../auth/demo";

import {
  seed,
  money,
  total,
  salesValue,
  purchaseValue,
  count,
  incoming,
  outgoing,
  type DB,
  type Company,
  type Store,
} from "./demoData";

import {
  Cards,
  EntityForm,
  GridTable,
  Modal,
  SearchBox,
  type Save,
} from "@/components/workspace/AdminKit";

import {
  Staff,
  Suppliers,
} from "./DemoPeople";

import {
  Charts,
  StoreDetail,
} from "./StoreDetail";

// ==========================================
// DEMO STORAGE
// ==========================================

const key = "ims.superadmin.ui.v1";

function watch(cb: () => void) {
  window.addEventListener("hashchange", cb);

  return () =>
    window.removeEventListener("hashchange", cb);
}

const go = (path = "") => {
  location.hash = path || "companies";
  window.scrollTo(0, 0);
};

// ==========================================
// ADMIN DEMO COMPONENT
// ==========================================

export default function AdminDemo() {
  const router = useRouter();

  const [db, setDb] = useState<DB>(() => {
    try {
      return (
        JSON.parse(localStorage.getItem(key) || "null") ||
        seed()
      );
    } catch {
      return seed();
    }
  });

  const hash = useSyncExternalStore(
    watch,
    () => location.hash.slice(1),
    () => "",
  );

  const [
    cid,
    view = "",
    sid,
    rawTab,
  ] = hash.split("/");

  const tab =
    storeNavigation.find(
      ([id]) => id === rawTab,
    )?.[0] || "overview";

  const c = db.companies.find(
    (x) => x.id === cid,
  );

  const stores = db.stores.filter(
    (x) => x.company === cid,
  );

  const store = stores.find(
    (x) => x.id === sid,
  );

  const [lastCompany, setLastCompany] =
    useState("");

  const navCompany =
    c ||
    db.companies.find(
      (item) => item.id === lastCompany,
    ) ||
    db.companies[0];

  const [collapsed, collapse] =
    useState(false);

  const [mobile, show] =
    useState(false);

  const [menu, toggle] =
    useState(false);

  const [q, Q] =
    useState("");

  const [dialog, open] =
    useState("");

  const [msg, toast] =
    useState("");

  const timer = useRef<
    ReturnType<typeof setTimeout> | undefined
  >(undefined);

  useEffect(
    () => () => clearTimeout(timer.current),
    [],
  );

  // ========================================
  // NOTIFICATION
  // ========================================

  function notify(text: string) {
    toast(text);

    clearTimeout(timer.current);

    timer.current = setTimeout(
      () => toast(""),
      3000,
    );
  }

  // ========================================
  // SAVE DEMO DATA
  // ========================================

  function persist(
    next: DB,
    message: string,
  ) {
    setDb(next);

    try {
      localStorage.setItem(
        key,
        JSON.stringify(next),
      );

      notify(message);
    } catch {
      notify(
        "Storage full. Changes last until reload.",
      );
    }
  }

  const save: Save = (edit, message) => {
    const next = structuredClone(db);

    edit(next);

    if (c && message) {
      next.events.unshift({
        company: cid,
        title: message,
        description: store?.name || c.name,
      });
    }

    persist(next, message);
  };

  // ========================================
  // NAVIGATION
  // ========================================

  function move(path = "") {
    const [nextCompany] = path.split("/");

    const activeCompany =
      db.companies.find(
        (item) => item.id === nextCompany,
      ) || c;

    if (activeCompany) {
      setLastCompany(activeCompany.id);
    }

    Q("");
    show(false);
    toggle(false);

    go(path);
  }

  // ========================================
  // SEARCH
  // ========================================

  const search = q.toLowerCase().trim();

  const match = (a: string) =>
    a.toLowerCase().includes(search);

  const matches = c
    ? stores.filter((x) =>
        match(
          x.name +
          " " +
          x.code +
          " " +
          x.city,
        ),
      )
    : db.companies.filter((x) =>
        match(
          [
            x.name,
            x.code,
            x.email,
            x.gst,
          ].join(" "),
        ),
      );

  const editing =
    cid === "new" || view === "edit";

  const adding =
    view === "add-store" ||
    view === "edit-store";

  const current =
    companyNavigation.find(
      (x) => x[0] === view,
    )?.[1] || "Store Overview";

  // ========================================
  // MAIN LAYOUT
  // ========================================

  return (
    <div
      className={
        "ims " +
        (db.dark ? "night " : "") +
        (collapsed ? "mini " : "") +
        (mobile ? "shown" : "")
      }
    >
      {mobile && (
        <button
          className="shade"
          aria-label="Close navigation"
          onClick={() => show(false)}
        />
      )}

      {/* SIDEBAR */}

      <AdminSidebar
        companies={db.companies}
        company={navCompany}
        view={view}
        companyPage={!c || editing}
        collapsed={collapsed}
        mobile={mobile}
        menu={menu}
        onToggle={() => {
          if (mobile) {
            show(false);
          } else {
            collapse(!collapsed);
          }

          toggle(false);
        }}
        onMenu={() => toggle(!menu)}
        onSettings={() => open("settings")}
        onLogout={() => open("logout")}
        move={move}
      />

      {/* MAIN CONTENT */}

      <main className="main">

        {/* HEADER */}

        <header className="box top">

          <button
            className="mobileTrigger"
            aria-label="Menu"
            onClick={() => show(true)}
          >
            <Menu />
          </button>

          <div className="crumb">

            {c && !editing ? (
              <>
                <button
                  onClick={() =>
                    move(cid + "/stores")
                  }
                >
                  {store ? "Stores" : c.name}
                </button>

                <ChevronRight />

                {store?.name || current}
              </>
            ) : (
              "Companies"
            )}

          </div>

          {/* GLOBAL SEARCH */}

          <div className="global">

            <SearchBox
              placeholder={
                c
                  ? "Search stores"
                  : "Search companies"
              }
              value={q}
              set={Q}
            />

            {c && search && (

              <div className="floating box">

                {matches.map((x) => (
                  <button
                    key={x.id}
                    onClick={() =>
                      move(
                        cid +
                        "/store/" +
                        x.id +
                        "/overview",
                      )
                    }
                  >
                    {x.name} · {x.code}
                  </button>
                ))}

                {!matches.length && (
                  <small>
                    No matching stores
                  </small>
                )}

              </div>

            )}

          </div>

          {/* PROFILE AND THEME */}

          <div className="row">

            <button
              aria-label="Toggle theme"
              onClick={() =>
                persist(
                  {
                    ...db,
                    dark: !db.dark,
                  },
                  "",
                )
              }
            >
              {db.dark ? (
                <Moon />
              ) : (
                <Sun />
              )}
            </button>

            <button
              className="profile"
              onClick={() =>
                open("settings")
              }
            >
              <i />

              <span>
                {db.admin}

                <small>
                  Super Admin
                </small>
              </span>
            </button>

          </div>

        </header>

        {/* SCREEN CONTENT */}

        <div
          className="content"
          key={hash}
        >

          {/* CREATE / EDIT COMPANY */}

          {editing ? (

            <EntityForm
              company
              edit={!!c}
              initial={
                c
                  ? { ...c }
                  : {
                      country: "India",
                      logo: "",
                      code:
                        "COM-" +
                        String(
                          db.companies.length + 1,
                        ).padStart(3, "0"),
                    }
              }
              back={() => move()}
              submit={(v) => {

                if (
                  db.companies.some(
                    (x) =>
                      x.code === v.code &&
                      x.id !== c?.id,
                  )
                ) {
                  return "Company code already exists.";
                }

                const x = {
                  ...v,
                  id: c?.id || crypto.randomUUID(),
                } as Company;

                save(
                  (d) => {
                    if (c) {
                      d.companies[
                        d.companies.findIndex(
                          (z) => z.id === cid,
                        )
                      ] = x;
                    } else {
                      d.companies.push(x);
                    }
                  },
                  c
                    ? "Company updated"
                    : "Company created",
                );

                move();
              }}
            />

          ) : !c ? (

            /* SELECT COMPANY */

            <>

              <h1>Select a company</h1>

              <div className="companyGrid">

                {db.companies
                  .filter((x) =>
                    matches.some(
                      (y) => y === x,
                    ),
                  )
                  .map((x) => (

                    <article
                      className="box companyCard"
                      key={x.id}
                    >

                      <div className="row">

                        <Logo c={x} />

                        <div>
                          <h2>{x.name}</h2>

                          <small>
                            Company Code: {x.code}
                          </small>
                        </div>

                      </div>

                      <div>
                        <small>GSTIN</small>

                        {x.gst || "—"}
                      </div>

                      <div>
                        <small>
                          Registered Address
                        </small>

                        {x.address}, {x.city},{" "}
                        {x.state} – {x.pin},{" "}
                        {x.country}
                      </div>

                      <div className="contacts">

                        <span>
                          <Mail />
                          {x.email}
                        </span>

                        <span>
                          <Phone />
                          {x.phone}
                        </span>

                      </div>

                      <div className="row">

                        <button
                          className="btn2"
                          onClick={() =>
                            move(x.id + "/edit")
                          }
                        >
                          <Pencil /> Edit
                        </button>

                        <button
                          className="primary"
                          onClick={() =>
                            move(x.id + "/stores")
                          }
                        >
                          <Eye /> View Company
                        </button>

                      </div>

                    </article>

                  ))}

                {/* ADD COMPANY */}

                <button
                  className="box newCo"
                  onClick={() => move("new")}
                >
                  <i>
                    <Plus />
                  </i>

                  Add New Company
                </button>

              </div>

              {!matches.length && (
                <p>No matching companies</p>
              )}

            </>

          ) : adding ? (

            /* CREATE / EDIT STORE */

            <EntityForm
              company={false}
              edit={!!store}
              initial={
                store
                  ? Object.fromEntries(
                      Object.entries(store).filter(
                        (
                          entry,
                        ): entry is [string, string] =>
                          typeof entry[1] === "string",
                      ),
                    )
                  : {
                      code:
                        "STR-" +
                        String(
                          stores.length + 1,
                        ).padStart(3, "0"),

                      type: "Warehouse",
                      gst: c.gst,
                    }
              }
              back={() =>
                move(cid + "/stores")
              }
              submit={(v) => {

                if (
                  stores.some(
                    (x) =>
                      x.code === v.code &&
                      x.id !== sid,
                  )
                ) {
                  return "Store code already exists.";
                }

                const x = {
                  stock: [],
                  sales: [],
                  orders: [],
                  active: true,
                  ...store,
                  ...v,
                  id:
                    store?.id ||
                    crypto.randomUUID(),
                  company: cid,
                } as Store;

                save(
                  (d) => {
                    if (store) {
                      d.stores[
                        d.stores.findIndex(
                          (z) => z.id === sid,
                        )
                      ] = x;
                    } else {
                      d.stores.push(x);
                    }
                  },
                  store
                    ? "Store updated"
                    : "Store created",
                );

                move(cid + "/stores");
              }}
            />

          ) : view === "approvals" ? (

            /* =================================
               NEW APPROVALS SCREEN — DEMO MODE
            ================================= */

            <div
              className="box"
              style={{
                padding: 20,
              }}
            >
              <h1>Approvals</h1>

              <p>
                Approvals requires live mode
                and a real Super Admin account.
              </p>
            </div>

          ) : view === "employees" ? (

            /* EMPLOYEE MANAGEMENT */

            <Staff
              db={db}
              cid={cid}
              save={save}
              move={move}
            />

          ) : view === "suppliers" ? (

            /* SUPPLIERS */

            <Suppliers
              stores={stores}
              move={move}
            />

          ) : store ? (

            /* STORE DETAILS */

            <StoreDetail
              store={store}
              tab={tab}
              save={save}
              move={move}
            />

          ) : (

            /* DASHBOARD / STORE OVERVIEW */

            <Home
              db={db}
              stores={stores}
              cid={cid}
              move={move}
              overview={view === "stores"}
            />

          )}

        </div>

      </main>

      {/* =====================================
          SETTINGS AND LOGOUT MODAL
      ===================================== */}

      {dialog && (

        <Modal
          title={
            dialog === "settings"
              ? "System Settings"
              : dialog === "logout"
                ? "Log out of IMS?"
                : "Reset demo data?"
          }
          close={() => open("")}
        >

          {dialog === "settings" ? (

            <form
              onSubmit={(e) => {

                e.preventDefault();

                const data =
                  new FormData(e.currentTarget);

                persist(
                  {
                    ...db,
                    admin:
                      String(
                        data.get("name"),
                      ).trim() || db.admin,

                    dark: data.has("dark"),
                  },
                  "Settings saved",
                );

                open("");
              }}
            >

              <label>
                Super Admin name

                <input
                  name="name"
                  required
                  maxLength={40}
                  defaultValue={db.admin}
                />
              </label>

              <label className="row">

                <input
                  type="checkbox"
                  name="dark"
                  defaultChecked={db.dark}
                />

                Dark mode

              </label>

              <footer>

                <button
                  type="button"
                  className="danger"
                  onClick={() =>
                    open("reset")
                  }
                >
                  Reset demo data
                </button>

                <button className="primary">
                  <Check />

                  Save Changes
                </button>

              </footer>

            </form>

          ) : (

            <>

              <p>
                {dialog === "logout"
                  ? "Your demo changes will stay in this browser."
                  : "All local changes will be replaced by the original sample records."}
              </p>

              <footer>

                <button
                  className="btn2"
                  onClick={() => open("")}
                >
                  Cancel
                </button>

                <button
                  className="primary"
                  onClick={() => {

                    if (dialog === "logout") {

                      demoAccess(false);

                      router.replace("/login");

                    } else {

                      persist(
                        seed(),
                        "Demo reset",
                      );

                      setLastCompany("");

                      open("");

                      move();

                    }
                  }}
                >
                  {dialog === "logout"
                    ? "Log Out"
                    : "Reset"}
                </button>

              </footer>

            </>

          )}

        </Modal>

      )}

      {/* NOTIFICATION TOAST */}

      {msg && (

        <div
          role="status"
          className="toast"
        >
          <Check />

          {msg}

        </div>

      )}

    </div>
  );
}

// ==========================================
// DASHBOARD AND STORE OVERVIEW
// ==========================================

function Home({
  db,
  stores,
  cid,
  move,
  overview,
}: {
  db: DB;
  stores: Store[];
  cid: string;
  move: (x: string) => void;
  overview: boolean;
}) {

  const [q, Q] =
    useState("");

  const staff = db.people.filter(
    (p) => p.company === cid,
  );

  const orders = stores.flatMap(
    (s) => s.orders,
  );

  // ========================================
  // RECENT ACTIVITIES
  // ========================================

  const activity = [

    ...db.events.filter(
      (x) => x.company === cid,
    ),

    ...orders.slice(0, 4).map((o) => ({

      title:
        o.status === "RFQ pending"
          ? "RFQ submitted"
          : o.status === "GRN pending"
            ? "GRN submitted"
            : o.status === "Approved"
              ? "Stock updated"
              : o.status === "Converted"
                ? "Purchase recorded"
                : o.status,

      description:
        o.supplier +
        " · " +
        (
          o.status.startsWith("RFQ")
            ? o.rfq
            : o.grn
        ),
    })),

  ].slice(0, 5);

  const add = (

    <button
      className="primary"
      onClick={() =>
        move(cid + "/add-store")
      }
    >
      <Plus />

      Add Store
    </button>

  );

  return (
    <>

      {/* SUMMARY CARDS */}

      <div className="between headStats">

        <Cards
          data={
            overview
              ? [
                  [
                    "Total Stores",
                    stores.length,
                  ],

                  [
                    "Active Stores",
                    stores.filter(
                      (x) => x.active,
                    ).length,
                  ],

                  [
                    "Total Employees",
                    staff.length,
                  ],
                ]
              : [
                  [
                    "Total Stores",
                    stores.length,
                  ],

                  [
                    "Inventory Value",
                    money(
                      stores.reduce(
                        (sum, s) =>
                          sum + total(s.stock),
                        0,
                      ),
                    ),
                  ],

                  [
                    "Pending RFQs",
                    orders.filter(
                      (o) =>
                        o.status === "RFQ pending",
                    ).length,
                  ],

                  [
                    "Pending GRNs",
                    orders.filter(
                      (o) =>
                        o.status === "GRN pending",
                    ).length,
                  ],
                ]
          }
        />

        {overview && add}

      </div>

      {/* SEARCH OR DASHBOARD CHARTS */}

      {overview ? (

        <SearchBox
          placeholder="Search by store code or store name"
          value={q}
          set={Q}
        />

      ) : (

        <Charts stores={stores} />

      )}

      {/* STORE OVERVIEW TABLE */}

      <div
        className={
          overview ? "" : "dashboardBottom"
        }
      >

        <section className="box storeTable">

          <div className="between">

            <div>

              <h2>Store Overview</h2>

              {overview && (
                <small>
                  Latest system activities and updates
                </small>
              )}

            </div>

            {!overview && add}

          </div>

          <GridTable
            headers={[
              "Store Name",

              overview
                ? "Stock Items"
                : "Stock Qty",

              "Purchase",
              "Sales",
              "Stock IN",
              "Stock OUT",
              "Action",
            ]}
            rows={stores

              .filter((s) =>
                (s.name + s.code)
                  .toLowerCase()
                  .includes(q.toLowerCase()),
              )

              .map((s) => [

                s.name,

                count(s),

                money(purchaseValue(s)),

                money(salesValue(s)),

                incoming(s),

                outgoing(s),

                <button
                  key={s.id}
                  className="link"
                  onClick={() =>
                    move(
                      cid +
                      "/store/" +
                      s.id +
                      "/overview",
                    )
                  }
                >
                  View
                </button>,

              ])}
          />

        </section>

        {/* RECENT ACTIVITIES */}

        {!overview && (

          <section className="box activity">

            <h2>Recent Activities</h2>

            <small>
              Latest system activities and updates
            </small>

            {activity.map((a, i) => (

              <div
                className="row"
                key={i}
              >

                <i>
                  <UserRound />
                </i>

                <div>

                  {a.title}

                  <small>
                    {a.description}
                  </small>

                </div>

              </div>

            ))}

            {!activity.length && (
              <p>No recent activity</p>
            )}

          </section>

        )}

      </div>

    </>
  );
}