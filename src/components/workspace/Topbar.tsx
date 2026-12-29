"use client";
import { Menu, Search, Sun, Moon } from "lucide-react";
import type { IMSUser } from "@/features/auth/contracts";
import { ui as s } from "./ui";

export type SearchProps = {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
};
type Props = {
  night: boolean;
  switchTheme: () => void;
  user: IMSUser;
  title: string;
  search?: SearchProps;
  open: () => void;
  profile: () => void;
  menuOpen: boolean;
};
export default function Topbar({
  user,
  title,
  search,
  open,
  profile,
  menuOpen,
  night,
  switchTheme,
}: Props) {
  const role =
    user.role === "super_admin" ? "Super Admin" : user.designation || "User";
  const name = user.name.trim() || user.email;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
  return (
    <header
      className={
        s.top +
        (search
          ? " xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(240px,26%)_minmax(0,1fr)] xl:[&>button:last-child]:justify-self-end xl:[&>button:last-child]:max-w-full xl:[&>span]:truncate xl:[&>button_span]:truncate"
          : "")
      }
    >
      <button
        type="button"
        className={s.hamburger}
        aria-label="Open menu"
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        onClick={open}
      >
        <Menu aria-hidden />
      </button>
      <span className={s.crumb} title={title}>
        {title}
      </span>
      {search && (
        <label className={s.search}>
          <Search aria-hidden />
          <input
            aria-label={search.placeholder}
            type="search"
            placeholder="Search"
            value={search.query}
            onChange={(e) => search.onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") search.onQuery("");
            }}
          />
        </label>
      )}
      <div className="ml-auto flex min-w-0 items-center justify-end gap-1 sm:gap-3">
        <button
          type="button"
          aria-label="Night theme"
          aria-pressed={night}
          className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-off-white"
          onClick={switchTheme}
        >
          {night ? <Moon /> : <Sun className="size-6!" />}
        </button>
        <button
          type="button"
          className={s.profile + " ml-0! min-w-0 p-0! sm:pr-4!"}
          aria-label="Account settings"
          title={name + " · " + role}
          aria-haspopup="dialog"
          onClick={profile}
        >
          <b aria-hidden>{initials}</b>
          <span>
            {name}
            <small>{role}</small>
          </span>
        </button>
      </div>
    </header>
  );
}
