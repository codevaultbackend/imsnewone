"use client";

import { useState } from "react";

import {
  LayoutDashboard,
  ChartColumnIncreasing,
  Users,
  Mail,
  Phone,
  Plus,
  Eye,
} from "lucide-react";

import Shell from "@/components/workspace/Shell";

import Dialog from "@/components/workspace/Dialog";

import type { IMSUser } from "@/features/auth/contracts";

import {
  companyPath,
  companies,
  save,
  values,
  type Company,
} from "./management";

import {
  Data,
  SaveForm,
  Fields,
} from "./Data";

import Dashboard from "./Dashboard";

import s from "@/components/workspace/ui";

export default function CompanyWorkspace({
  user,
}: {
  user: IMSUser;
}) {
  const [current, select] = useState<Company>();

  const [adding, add] = useState(false);

  const [query, search] = useState("");

  const [view, show] = useState(0);

  // ========================================
  // NAVIGATION
  // ========================================

  function navigate(
    company?: Company,
    next = 0,
  ) {
    select(company);
    show(next);
    search("");
  }

  // ========================================
  // SIDEBAR MENU
  // ========================================

  const items = [
    "Dashboard",
    "Store Overview",
    "Employee Management",
  ].map((label, i) => ({
    label,

    icon: [
      LayoutDashboard,
      ChartColumnIncreasing,
      Users,
    ][i],

    active: i === view,

    action: () => navigate(current, i),
  }));

  return (
    <Shell
      user={user}
      title={
        current
          ? current.company_name +
            " › " +
            items[view].label
          : "Companies"
      }
      items={current ? items : []}
      company={current?.company_name}
      switchCompany={() => navigate()}
      search={{
        query,
        onQuery: search,

        placeholder: current
          ? view === 2
            ? "Search employees"
            : "Search stores"
          : "Search companies",
      }}
    >
      {current ? (
        <Dashboard
          key={current.id}
          company={current}
          view={view}
          query={query}
          navigate={(v) =>
            navigate(current, v)
          }
        />
      ) : (
        <>
          <h1>Select a company</h1>

          <Data
            path={companyPath()}
            schema={companies}
          >
            {({ companies: list }, reload) => {
              const filtered = list.filter((c) =>
                [
                  c.company_name,
                  c.company_code,
                  c.email,
                  c.gst_number,
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes(
                    query.trim().toLowerCase(),
                  ),
              );

              return (
                <>
                  {!filtered.length && (
                    <p>
                      {list.length
                        ? "No matching companies."
                        : "Create your first company."}
                    </p>
                  )}

                  <section
                    className={s.companies}
                  >
                    {filtered.map((c) => (
                      <article
                        key={c.id}
                        className={s.card}
                      >
                        <div
                          className={s.identity}
                        >
                          <b>
                            {c.company_name[0]}
                          </b>

                          <div>
                            <h2>
                              {c.company_name}
                            </h2>

                            <small>
                              Company Code:{" "}
                              {c.company_code}
                            </small>
                          </div>
                        </div>

                        <div>
                          <small>GSTIN</small>

                          {c.gst_number || "—"}
                        </div>

                        <div>
                          <small>
                            Registered Address
                          </small>

                          {[
                            c.address,
                            c.city,
                            c.state,
                            c.pincode,
                            c.country,
                          ]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </div>

                        <div
                          className={s.contacts}
                        >
                          <span>
                            <Mail />
                            {c.email || "—"}
                          </span>

                          <span>
                            <Phone />
                            {c.phone || "—"}
                          </span>
                        </div>

                        <div
                          className={s.buttons}
                        >
                          <small>
                            {c.status}
                          </small>

                          <button
                            className={s.primary}
                            onClick={() =>
                              navigate(c)
                            }
                          >
                            <Eye />
                            View Company
                          </button>
                        </div>
                      </article>
                    ))}

                    <button
                      className={s.add}
                      onClick={() => add(true)}
                    >
                      <Plus />

                      Add New Company
                    </button>
                  </section>

                  {adding && (
                    <Dialog
                      title="Add New Company"
                      close={() => add(false)}
                    >
                      <SaveForm
                        label="Create company"
                        submit={async (form) => {
                          const data =
                            values(form);

                          await save(
                            companyPath(),
                            "POST",
                            {
                              ...data,

                              company_code:
                                data.company_code.toUpperCase(),
                            },
                          );

                          add(false);

                          search("");

                          reload();
                        }}
                      >
                        <Fields
                          required={[
                            "company_name",
                            "company_code",
                          ]}
                          names={[
                            "company_name",
                            "company_code",
                            "legal_name",
                            "email",
                            "phone",
                            "address",
                            "city",
                            "state",
                            "pincode",
                            "country",
                            "gst_number",
                            "pan_number",
                            "logo",
                          ]}
                        />
                      </SaveForm>
                    </Dialog>
                  )}
                </>
              );
            }}
          </Data>
        </>
      )}
    </Shell>
  );
}