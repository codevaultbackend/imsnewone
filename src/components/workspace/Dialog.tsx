"use client";

import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";

import { X } from "lucide-react";

import { Brand } from "./Sidebar";

import s from "./ui";

type Props = {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
};

export default function Dialog({
  title,
  close,
  children,
  drawer = false,
}: Props) {
  const ref =
    useRef<HTMLDialogElement>(null);

  const id = useId();

  useEffect(() => {
    const element = ref.current!;

    element.showModal();

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      element.close();

      document.body.style.overflow =
        previousOverflow;
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={
        drawer ? s.drawer : s.modal
      }
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <div className={s.inner}>
        <div className={s.row}>
          {drawer ? (
            <div id={id}>
              <Brand />
            </div>
          ) : (
            <h2 id={id}>
              {title}
            </h2>
          )}

          <button
            type="button"
            aria-label="Close"
            onClick={close}
          >
            <X />
          </button>
        </div>

        {children}
      </div>
    </dialog>
  );
}