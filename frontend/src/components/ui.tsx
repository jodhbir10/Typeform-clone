"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Ellipsis, X } from "lucide-react";

export function Logo() {
  return (
    <span className="logo" aria-label="Formora">
      <svg viewBox="0 0 36 36" width="32" height="32" aria-hidden>
        <rect width="36" height="36" rx="10" fill="#382f3b" />
        <path d="M9 9h20l-5 6H9z" fill="#dfc0fc" />
        <path d="M9 17h15l-5 6H9z" fill="white" />
        <path d="M9 23h8l-8 7z" fill="#9edcc9" />
      </svg>
      Formora
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
  styleName = "",
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  styleName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog
      .querySelector<HTMLElement>('input[type="search"],[data-focus]')
      ?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className={styleName}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div>
        <header className="bar">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Menu({
  label,
  actions,
}: {
  label: string;
  actions: Record<string, () => void>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [above, setAbove] = useState(false);
  return (
    <div
      ref={ref}
      className="menu"
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          ref.current?.querySelector("button")?.focus();
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const actions = Array.from(
            e.currentTarget.querySelectorAll<HTMLButtonElement>(
              ".popover button",
            ),
          );
          const current = actions.findIndex(
            (item) => item === document.activeElement,
          );
          const next =
            e.key === "ArrowDown"
              ? current + 1
              : current <= 0
                ? actions.length - 1
                : current - 1;
          actions[next % actions.length]?.focus();
        }
      }}
    >
      <button
        className="icon"
        aria-expanded={open}
        aria-label={label}
        onClick={(e) => {
          setAbove(
            e.currentTarget.getBoundingClientRect().bottom >
              window.innerHeight - 175,
          );
          setOpen(!open);
        }}
      >
        <Ellipsis />
      </button>
      {open && (
        <div className={"popover " + (above ? "above" : "")}>
          {Object.entries(actions).map(([name, run]) => (
            <button
              key={name}
              className={name === "Delete" ? "danger" : ""}
              onClick={() => {
                ref.current?.querySelector("button")?.focus();
                setOpen(false);
                run();
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Toast({
  message,
  clear,
}: {
  message: string;
  clear: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(clear, 4000);
    return () => clearTimeout(timer);
  }, [clear]);
  return (
    <div className="toast" role="status">
      {message}
      <button onClick={clear} aria-label="Dismiss">
        <X />
      </button>
    </div>
  );
}
