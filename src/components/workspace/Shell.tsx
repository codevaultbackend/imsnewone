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
  const [night, setNight] = useState(false);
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
      className={
        s.shell +
        (user.role === "user"
          ? " xl:p-[1.12vw] xl:gap-[1.12vw] xl:[&_aside]:p-4 xl:[&_aside]:top-[1.12vw] xl:[&_aside]:h-[calc(100dvh-2.24vw)] xl:[&_nav]:gap-[clamp(4px,1vh,12px)] xl:[&_nav>a]:min-h-11 xl:[&_nav>a]:py-2 xl:[&_nav>button]:py-2 xl:[&_header]:min-h-[4.45vw] xl:[&_header]:px-[1vw] xl:[&_header]:py-2 xl:data-[collapsed=true]:grid-cols-[80px_minmax(0,1fr)] xl:data-[collapsed=true]:[&_aside]:p-2 [&_header_input]:min-h-control [&_header]:text-grid [&_header_label]:max-w-none [&_header_b]:size-[clamp(38px,2.7vw,56px)] [&_header_button]:min-w-0 [&_header_button_span]:min-w-0 [&_header_button_span]:truncate [&_header_small]:truncate [&_aside]:[scrollbar-width:thin]"
          : "")
      }
      data-night={night}
      data-collapsed={collapsed}
    >
      <aside className={s.rail}>
        <Sidebar {...props} collapsed={collapsed} toggle={toggle} />
      </aside>
      <main className={s.main}>
        <Topbar
          night={night}
          switchTheme={() => setNight(!night)}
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
