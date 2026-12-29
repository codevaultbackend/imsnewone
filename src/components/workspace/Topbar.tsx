"use client";

import { useRef } from "react";

import {
  Menu,
  Search,
  X,
} from "lucide-react";

import type {
  IMSUser,
} from "@/features/auth/contracts";

/* =========================================
   TYPES
========================================= */

export type SearchProps = {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
};

type Props = {
  user: IMSUser;
  title: string;
  search?: SearchProps;
  open: () => void;
  profile: () => void;
  menuOpen: boolean;
};

/* =========================================
   TOPBAR
========================================= */

export default function Topbar({
  user,
  title,
  search,
  open,
  profile,
  menuOpen,
}: Props) {
  const input =
    useRef<HTMLInputElement>(null);

  /* =======================================
     USER DETAILS
  ======================================= */

  const role =
    user.role === "super_admin"
      ? "Super Admin"
      : "Employee";

  const name =
    user.name.trim() || user.email;

  const duplicate =
    name.toLowerCase() ===
    role.toLowerCase();

  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();

  /* =======================================
     CLEAR SEARCH
  ======================================= */

  function clear() {
    search?.onQuery("");
    input.current?.focus();
  }

  return (
    <header
      className="
        grid
        min-w-0

        grid-cols-[44px_minmax(0,1fr)_44px]

        items-center
        gap-2

        rounded-2xl

        border
        border-stroke

        bg-white

        p-2

        min-[741px]:grid-cols-[44px_1fr_32%_1fr]
        min-[741px]:gap-4
        min-[741px]:p-3

        min-[961px]:grid-cols-[1fr_clamp(220px,26%,408px)_1fr]
        min-[961px]:px-5
        min-[961px]:py-4
      "
    >
      {/* ===================================
          MOBILE HAMBURGER
      =================================== */}

      <button
        type="button"
        onClick={open}
        aria-label="Open menu"
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        className="
          col-start-1
          row-start-1

          grid
          size-11

          place-items-center

          rounded-lg

          hover:bg-primary-soft

          min-[961px]:hidden
        "
      >
        <Menu
          size={22}
          aria-hidden
        />
      </button>

      {/* ===================================
          BREADCRUMB
      =================================== */}

      <span
        className="
          col-span-full
          row-start-2

          min-w-0

          px-1

          text-body-medium
          text-secondary

          min-[741px]:col-span-1
          min-[741px]:row-start-1
          min-[741px]:px-0
        "
      >
        {title}
      </span>

      {/* ===================================
          GLOBAL SEARCH
      =================================== */}

      {search && (
        <div
          className="
            relative

            col-start-2
            row-start-1

            min-w-0

            min-[741px]:col-start-3
            min-[961px]:col-start-2
          "
        >
          {/* SEARCH ICON */}

          <Search
            aria-hidden
            strokeWidth={1.7}
            className="
              pointer-events-none

              absolute
              left-3
              top-1/2

              size-5

              -translate-y-1/2

              text-secondary
            "
          />

          {/* SEARCH INPUT */}

          <input
            ref={input}
            type="text"
            role="searchbox"
            autoComplete="off"
            aria-label={search.placeholder}
            placeholder="Search"
            value={search.query}
            onChange={(event) =>
              search.onQuery(
                event.target.value,
              )
            }
            onKeyDown={(event) => {
              if (
                event.key === "Escape" &&
                !event.nativeEvent.isComposing
              ) {
                clear();
              }
            }}
            className="
              m-0!

              block

              h-11
              w-full
              min-w-0

              appearance-none

              rounded-[10px]!

              border-0!

              bg-off-white!

              px-11!
              py-0!

              text-body
              text-ink

              shadow-none
              outline-none

              placeholder:text-placeholder

              focus:ring-2
              focus:ring-primary/40

              min-[961px]:h-12
              min-[1600px]:h-14
            "
          />

          {/* CLEAR BUTTON */}

          {search.query && (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear search"
              className="
                absolute

                right-0
                top-1/2

                grid
                size-11

                -translate-y-1/2

                place-items-center

                rounded-lg

                text-secondary

                hover:text-primary
              "
            >
              <X
                size={18}
                aria-hidden
              />
            </button>
          )}
        </div>
      )}

      {/* ===================================
          PROFILE
      =================================== */}

      <button
        type="button"
        aria-label="Account settings"
        aria-haspopup="dialog"
        onClick={profile}
        title={
          duplicate
            ? name
            : `${name} · ${role}`
        }
        className="
          col-start-3
          row-start-1

          flex

          min-h-11
          min-w-0
          max-w-full

          items-center
          gap-3

          justify-self-end

          rounded-3xl

          border
          border-stroke

          bg-white

          p-px

          text-left

          hover:border-primary

          min-[741px]:col-start-4
          min-[741px]:pr-4

          min-[961px]:col-start-3
        "
      >
        {/* AVATAR */}

        <b
          aria-hidden
          className="
            grid

            size-10
            shrink-0

            place-items-center

            rounded-full

            bg-primary-soft

            text-body-medium-m
            text-primary

            min-[1600px]:size-12
          "
        >
          {initials}
        </b>

        {/* USER NAME AND ROLE */}

        <span
          className="
            hidden

            min-w-0

            whitespace-normal

            text-body
            font-medium

            min-[741px]:block
          "
        >
          {name}

          {!duplicate && (
            <small
              className="
                block

                text-caption
                text-secondary
              "
            >
              {role}
            </small>
          )}
        </span>
      </button>
    </header>
  );
}