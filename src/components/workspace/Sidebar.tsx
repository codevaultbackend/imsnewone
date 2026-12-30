"use client";

import Link from "next/link";
import {
  Building2,
  ChevronDown,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { signOut } from "@/features/auth/session";
import { ui as s } from "./ui";

export type MenuItem = { label: string; icon: LucideIcon; active: boolean } & (
  { href: string } | { action: () => void }
);
export type Navigation = {
  items: MenuItem[];
  subMenu?: { parent: string; links: MenuItem[] };
  company?: string;
  switchCompany?: () => void;
};
type Props = Navigation & {
  close: () => void;
  settings: () => void;
  toggle?: () => void;
  collapsed?: boolean;
};

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <strong className={s.brand + " [&_svg]:size-[35px]!"} aria-label="IMS">
      <svg aria-hidden viewBox="0 0 40 40">
        <rect width="40" height="40" rx="10" fill="currentColor" />
        <path
          d="M0 10H19V0M8 40V15H32V40M15 40V25H40"
          fill="none"
          stroke="white"
          strokeWidth="1.35"
        />
      </svg>
      {!compact && "IMS"}
    </strong>
  );
}

export default function Sidebar({
  items,
  subMenu,
  company,
  switchCompany,
  close,
  settings,
  toggle,
  collapsed = false,
}: Props) {
  const toggleName = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const label = (text: string) => ({
    "aria-label": text,
    title: collapsed ? text : undefined,
  });
  return (
    <nav className={s.nav} data-compact={collapsed} aria-label="Workspace">
      {toggle && (
        <div className={s.brandRow}>
          <Brand compact={collapsed} />
          <button
            type="button"
            aria-label={toggleName}
            title={toggleName}
            aria-expanded={!collapsed}
            onClick={toggle}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden />
            ) : (
              <PanelLeftClose aria-hidden />
            )}
          </button>
        </div>
      )}
      {company && switchCompany && (
        <div className={s.company}>
          {!collapsed && <div>Current Company</div>}
          <button
            type="button"
            {...label("Switch company: " + company)}
            onClick={() => {
              switchCompany();
              close();
            }}
          >
            {collapsed ? (
              <Building2 aria-hidden />
            ) : (
              <>
                <b aria-hidden>{company.trim().slice(0, 1).toUpperCase()}</b>
                <span>{company}</span>
                <ChevronDown aria-hidden />
              </>
            )}
          </button>
        </div>
      )}
      {company && !switchCompany && (
        <div className="ims-company">
          {!collapsed && (
            <p className="mb-2 font-medium text-ink">Your Company</p>
          )}
          <div
            title={company}
            aria-label={company}
            className={
              "flex items-center gap-3 rounded-[14px] border border-stroke p-3 font-medium xl:text-lg 2xl:min-h-[78px] 2xl:text-[22px] [&_span]:truncate" +
              (collapsed ? " !p-1 justify-center" : "")
            }
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
              {company.trim().slice(0, 1).toUpperCase()}
            </span>
            {!collapsed && <span>{company}</span>}
          </div>
        </div>
      )}
      {items.map((item) => {
        const content = (
          <>
            <item.icon aria-hidden />
            {!collapsed && <span>{item.label}</span>}
          </>
        );
        const props = {
          ...label(item.label),
          "aria-current": item.active ? ("page" as const) : undefined,
        };
        if (subMenu?.parent === item.label && "action" in item)
          return (
            <div key={item.label} className="sales-nav">
              <button
                type="button"
                {...props}
                aria-current={
                  !collapsed && subMenu.links.some((x) => x.active)
                    ? undefined
                    : props["aria-current"]
                }
                onClick={() => {
                  item.action();
                  close();
                }}
              >
                {content}
              </button>
              {!collapsed &&
                subMenu.links.map(
                  (sub) =>
                    "action" in sub && (
                      <button
                        key={sub.label}
                        type="button"
                        aria-current={sub.active ? "page" : undefined}
                        onClick={() => {
                          sub.action();
                          close();
                        }}
                      >
                        {sub.label}
                      </button>
                    ),
                )}
            </div>
          );
        return "href" in item ? (
          <Link key={item.href} href={item.href} {...props} onClick={close}>
            {content}
          </Link>
        ) : (
          <button
            type="button"
            key={item.label}
            {...props}
            onClick={() => {
              item.action();
              close();
            }}
          >
            {content}
          </button>
        );
      })}
      <button
        type="button"
        className={s.settings}
        aria-haspopup="dialog"
        {...label("System Settings")}
        onClick={settings}
      >
        <Settings aria-hidden />
        {!collapsed && <span>System Settings</span>}
      </button>
      <button type="button" {...label("Log Out")} onClick={signOut}>
        <LogOut aria-hidden />
        {!collapsed && <span>Log Out</span>}
      </button>
    </nav>
  );
}
