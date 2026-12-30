"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { IMSUser } from "@/features/auth/contracts";
import { signOut } from "@/features/auth/session";
import Sidebar, { type Navigation } from "./Sidebar";
import Topbar, { type SearchProps } from "./Topbar";
import Dialog from "./Dialog";
import { ui as s } from "./ui";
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
  const storageKey = "ims.sidebar.compact." + user.id;
  const themeKey = "ims.night." + user.id;
  const [night, setNight] = useState(() => {
    try {
      return localStorage.getItem(themeKey) === "1";
    } catch {
      return false;
    }
  });
  function switchTheme() {
    setNight(!night);
    try {
      localStorage.setItem(themeKey, night ? "0" : "1");
    } catch {
      /* Optional preference */
    }
  }
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  });
  function toggle() {
    setCollapsed(!collapsed);
    try {
      window.localStorage.setItem(storageKey, collapsed ? "0" : "1");
    } catch {
      /* Optional preference */
    }
  }
  const [panel, setPanel] = useState<"menu" | "settings" | null>(null);
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1023px)");
    function resize() {
      if (!mobile.matches)
        setPanel((value) => (value === "menu" ? null : value));
    }
    mobile.addEventListener("change", resize);
    return () => mobile.removeEventListener("change", resize);
  }, []);
  const close = () => setPanel(null);
  const settings = () => setPanel("settings");
  const props = { ...navigation, settings, close };
  return (
    <div
      className={s.shell + " ims-workspace"}
      data-night={night}
      data-collapsed={collapsed}
    >
      <aside className={s.rail}>
        <Sidebar {...props} collapsed={collapsed} toggle={toggle} />
      </aside>
      <main className={s.main}>
        <Topbar
          night={night}
          switchTheme={switchTheme}
          user={user}
          title={title}
          search={search}
          profile={settings}
          menuOpen={panel === "menu"}
          open={() => setPanel("menu")}
        />
        {children}
      </main>
      {panel === "menu" && (
        <Dialog title="IMS" drawer close={close}>
          <Sidebar {...props} />
        </Dialog>
      )}
      {panel === "settings" && (
        <Dialog title="System Settings" close={close}>
          <h3>{user.name}</h3>
          <p>{user.email}</p>
          <p>{user.role === "super_admin" ? "Super Admin" : "User"}</p>
          <button
            className={s.desktopToggle}
            onClick={() => {
              toggle();
              close();
            }}
          >
            {collapsed ? "Expand" : "Collapse"} desktop sidebar
          </button>
          <button className={s.primary} onClick={signOut}>
            Log Out
          </button>
        </Dialog>
      )}
    </div>
  );
}
