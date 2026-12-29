"use client";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type {
  IMSUser,
} from "@/features/auth/contracts";

import {
  signOut,
} from "@/features/auth/session";

import Sidebar, {
  type Navigation,
} from "./Sidebar";

import Topbar, {
  type SearchProps,
} from "./Topbar";

import Dialog from "./Dialog";

import s from "./ui";

/* =========================================
   WORKSPACE SHELL
========================================= */

export default function Shell({
  user,
  title,
  search,
  children,
  ...navigation
}: Navigation & {
  user: IMSUser;
  title: string;
  children: ReactNode;
  search?: SearchProps;
}) {
  /* =======================================
     USER SPECIFIC SIDEBAR PREFERENCE
  ======================================= */

  const storageKey =
    "ims.sidebar.compact." + user.id;

  const [collapsed, setCollapsed] = useState(
    () => {
      try {
        return (
          window.localStorage.getItem(
            storageKey,
          ) === "1"
        );
      } catch {
        return false;
      }
    },
  );

  /* =======================================
     SIDEBAR TOGGLE
  ======================================= */

  function toggle() {
    setCollapsed(!collapsed);

    try {
      window.localStorage.setItem(
        storageKey,
        collapsed ? "0" : "1",
      );
    } catch {
      // Sidebar remains usable without storage.
    }
  }

  /* =======================================
     MOBILE MENU AND SETTINGS
  ======================================= */

  const [panel, setPanel] = useState<
    "menu" | "settings" | null
  >(null);

  useEffect(() => {
    const mobile = window.matchMedia(
      "(max-width: 960px)",
    );

    function resize() {
      if (!mobile.matches) {
        setPanel((value) =>
          value === "menu" ? null : value,
        );
      }
    }

    mobile.addEventListener(
      "change",
      resize,
    );

    return () => {
      mobile.removeEventListener(
        "change",
        resize,
      );
    };
  }, []);

  const close = () => setPanel(null);

  const settings = () =>
    setPanel("settings");

  const props = {
    ...navigation,
    settings,
    close,
  };

  return (
    <div
      className={s.shell}
      data-collapsed={collapsed}
    >
      {/* DESKTOP SIDEBAR */}

      <aside className={s.rail}>
        <Sidebar
          {...props}
          collapsed={collapsed}
          toggle={toggle}
        />
      </aside>

      {/* MAIN CONTENT */}

      <main className={s.main}>
        <Topbar
          user={user}
          title={title}
          search={search}
          profile={settings}
          menuOpen={panel === "menu"}
          open={() => setPanel("menu")}
        />

        {children}
      </main>

      {/* MOBILE NAVIGATION */}

      {panel === "menu" && (
        <Dialog
          title="IMS"
          drawer
          close={close}
        >
          <Sidebar {...props} />
        </Dialog>
      )}

      {/* SYSTEM SETTINGS */}

      {panel === "settings" && (
        <Dialog
          title="System Settings"
          close={close}
        >
          <h3>{user.name}</h3>

          <p>{user.email}</p>

          <p>
            {user.role === "super_admin"
              ? "Super Admin"
              : "Employee"}
          </p>

          <button
            className={s.desktopToggle}
            onClick={() => {
              toggle();
              close();
            }}
          >
            {collapsed
              ? "Expand"
              : "Collapse"}{" "}
            desktop sidebar
          </button>

          <button
            className={s.primary}
            onClick={signOut}
          >
            Log Out
          </button>
        </Dialog>
      )}
    </div>
  );
}