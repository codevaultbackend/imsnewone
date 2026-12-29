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

import s from "./ui";

/* =========================================
   TYPES
========================================= */

export type MenuItem = {
  label: string;
  icon: LucideIcon;
  active: boolean;
} & (
  | { href: string }
  | { action: () => void }
);

export type Navigation = {
  items: MenuItem[];
  company?: string;
  switchCompany?: () => void;
};

type Props = Navigation & {
  close: () => void;
  settings: () => void;
  toggle?: () => void;
  collapsed?: boolean;
};

/* =========================================
   IMS BRAND
========================================= */

export function Brand({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <strong className={s.brand} aria-label="IMS">
      <svg aria-hidden viewBox="0 0 40 40">
        <rect
          width="40"
          height="40"
          rx="10"
          fill="currentColor"
        />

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

/* =========================================
   SIDEBAR
========================================= */

export default function Sidebar({
  items,
  company,
  switchCompany,
  close,
  settings,
  toggle,
  collapsed = false,
}: Props) {
  const toggleName = collapsed
    ? "Expand sidebar"
    : "Collapse sidebar";

  const label = (text: string) => ({
    "aria-label": text,
    title: collapsed ? text : undefined,
  });

  return (
    <nav
      className={s.nav}
      data-compact={collapsed}
      aria-label="Workspace"
    >
      {/* BRAND AND COLLAPSE BUTTON */}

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

      {/* COMPANY SWITCHER */}

      {company && switchCompany && (
        <div className={s.company}>
          {!collapsed && (
            <div>Current Company</div>
          )}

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
                <b aria-hidden>
                  {company
                    .trim()
                    .slice(0, 1)
                    .toUpperCase()}
                </b>

                <span>{company}</span>

                <ChevronDown aria-hidden />
              </>
            )}
          </button>
        </div>
      )}

      {/* ROLE BASED NAVIGATION */}

      {items.map((item) => {
        const content = (
          <>
            <item.icon aria-hidden />

            {!collapsed && (
              <span>{item.label}</span>
            )}
          </>
        );

        const props = {
          ...label(item.label),

          "aria-current": item.active
            ? ("page" as const)
            : undefined,
        };

        return "href" in item ? (
          <Link
            key={item.href}
            href={item.href}
            {...props}
            onClick={close}
          >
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

      {/* SYSTEM SETTINGS */}

      <button
        type="button"
        className={s.settings}
        aria-haspopup="dialog"
        {...label("System Settings")}
        onClick={settings}
      >
        <Settings aria-hidden />

        {!collapsed && (
          <span>System Settings</span>
        )}
      </button>

      {/* LOGOUT */}

      <button
        type="button"
        {...label("Log Out")}
        onClick={signOut}
      >
        <LogOut aria-hidden />

        {!collapsed && (
          <span>Log Out</span>
        )}
      </button>
    </nav>
  );
}