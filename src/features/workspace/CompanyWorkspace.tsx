"use client";
import { companyPath } from "./management";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { adminHome, companyUrl, views } from "@/features/auth/routes";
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
import Sales from "../sales/Sales";
import Shell from "@/components/workspace/Shell";
import Dialog from "@/components/workspace/Dialog";
import type { IMSUser } from "@/features/auth/contracts";
import { companies, save, values, type Company } from "./management";
import { Data, SaveForm, Fields } from "./Data";
import Dashboard from "./Dashboard";
import { ui as s } from "@/components/workspace/ui";
export default function CompanyWorkspace({ user }: { user: IMSUser }) {
  const params = useParams<{ companyId?: string; view?: string }>();
  const router = useRouter();
  const view = views.findIndex((x) => x === params.view);
  return (
    <Data path={companyPath()} schema={companies}>
      {({ companies: list }, reload) => {
        const current = list.find((x) => x.id === Number(params.companyId));
        if (params.companyId && !current)
          return (
            <div className="p-8">
              Company unavailable.{" "}
              <button
                className={s.outline}
                onClick={() => router.replace(adminHome)}
              >
                All companies
              </button>
            </div>
          );
        return (
          <CompanyScreen
            user={user}
            current={current}
            list={list}
            reload={reload}
            view={view}
            key={params.companyId + ":" + view}
          />
        );
      }}
    </Data>
  );
}
function CompanyScreen({
  user,
  current,
  list,
  reload,
  view,
}: {
  user: IMSUser;
  current?: Company;
  list: Company[];
  reload: () => void;
  view: number;
}) {
  const router = useRouter();
  const store = Number(useSearchParams().get("store"));
  const [adding, add] = useState(false);
  const [query, search] = useState("");
  function navigate(company?: Company, next = 0, bid?: number) {
    search("");
    router.push(company ? companyUrl(company.id, next, bid) : adminHome);
  }
  const items = [
    "Dashboard",
    "Store Overview",
    "Employee Management",
    "Sales",
  ].map((label, i) => ({
    label,
    icon: [
      LayoutDashboard,
      ChartColumnIncreasing,
      Users,
      ChartColumnIncreasing,
    ][i],
    active: i === view,
    href: current
      ? companyUrl(
          current.id,
          i,
          Number.isSafeInteger(store) && store > 0 ? store : undefined,
        )
      : adminHome,
  }));
  if (current && view === 3)
    return (
      <Sales
        key={current.id + ":" + store}
        user={user}
        admin={{
          id: current.id,
          name: current.company_name,
          branch: Number.isSafeInteger(store) && store > 0 ? store : undefined,
          items,
          switchCompany: () => navigate(),
        }}
      />
    );
  const filtered = list.filter((c) =>
    [c.company_name, c.company_code, c.email, c.gst_number]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <Shell
      user={user}
      title={
        current ? current.company_name + " › " + items[view].label : "Companies"
      }
      items={
        current
          ? items
          : [
              {
                label: "Companies",
                icon: LayoutDashboard,
                href: adminHome,
                active: true,
              },
            ]
      }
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
          navigate={(v, bid) => navigate(current, v, bid)}
        />
      ) : (
        <>
          <h1>Select a company</h1>
          {!filtered.length && (
            <p>
              {list.length
                ? "No matching companies."
                : "Create your first company."}
            </p>
          )}
          <section className={s.companies}>
            {filtered.map((c) => (
              <article key={c.id} className={s.card}>
                <div className={s.identity}>
                  <b>{c.company_name[0]}</b>
                  <div>
                    <h2>{c.company_name}</h2>
                    <small>Company Code: {c.company_code}</small>
                  </div>
                </div>
                <div>
                  <small>GSTIN</small>
                  {c.gst_number || "—"}
                </div>
                <div>
                  <small>Registered Address</small>
                  {[c.address, c.city, c.state, c.pincode, c.country]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </div>
                <div className={s.contacts}>
                  <span>
                    <Mail />
                    {c.email || "—"}
                  </span>
                  <span>
                    <Phone />
                    {c.phone || "—"}
                  </span>
                </div>
                <div className={s.buttons}>
                  <small>{c.status}</small>
                  <button className={s.primary} onClick={() => navigate(c)}>
                    <Eye />
                    View Company
                  </button>
                </div>
              </article>
            ))}
            <button className={s.add} onClick={() => add(true)}>
              <Plus />
              Add New Company
            </button>
          </section>
          {adding && (
            <Dialog title="Add New Company" close={() => add(false)}>
              <SaveForm
                label="Create company"
                submit={async (form) => {
                  const data = values(form);
                  if (!data.company_code || !data.company_name)
                    throw Error("Enter company name and code.");
                  await save(companyPath(), "POST", {
                    ...data,
                    company_code: data.company_code.toUpperCase(),
                  });
                  add(false);
                  search("");
                  reload();
                }}
              >
                <Fields
                  required={["company_name", "company_code"]}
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
      )}
    </Shell>
  );
}
