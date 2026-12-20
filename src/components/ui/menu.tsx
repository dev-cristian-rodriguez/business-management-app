"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "./core";

/**
 * Dropdown menu (desktop): a trigger button and a popover with items. Closes on outside click,
 * Escape and selection; arrow keys move between items.
 */
export function Menu({
  trigger,
  children,
  align = "end",
  side = "bottom",
  className,
  panelClassName,
  label,
}: {
  trigger: (p: { open: boolean; toggle: () => void; id: string }) => ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end";
  side?: "bottom" | "top";
  className?: string;
  panelClassName?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const items = [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
      if (!items.length) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement as HTMLElement);
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className={cn("relative", className)}>
      {trigger({ open, toggle: () => setOpen((o) => !o), id })}
      {open ? (
        <div
          id={id}
          role="menu"
          aria-label={label}
          className={cn(
            "absolute z-50 min-w-56 animate-pop rounded-2xl border border-line bg-card p-1.5 shadow-popover",
            align === "end" ? "right-0" : "left-0",
            side === "bottom" ? "top-full mt-2" : "bottom-full mb-2",
            panelClassName,
          )}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      ) : null}
    </div>
  );
}

const ITEM = "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition hover:bg-surface focus:bg-surface focus:outline-none";

export function MenuLink({ href, icon, children, hint, onSelect, tone }: { href: string; icon?: ReactNode; children: ReactNode; hint?: ReactNode; onSelect?: () => void; tone?: "danger" }) {
  return (
    <Link href={href} role="menuitem" onClick={onSelect} className={cn(ITEM, tone === "danger" && "text-expense hover:bg-expense-soft")}>
      {icon ? <span className="flex shrink-0 items-center text-muted">{icon}</span> : null}
      <span className="min-w-0 flex-1">{children}</span>
      {hint ? <span className="text-xs text-subtle">{hint}</span> : null}
    </Link>
  );
}

export function MenuButton({ onClick, icon, children, hint, tone, active }: { onClick: () => void; icon?: ReactNode; children: ReactNode; hint?: ReactNode; tone?: "danger"; active?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} aria-current={active || undefined} className={cn(ITEM, tone === "danger" && "text-expense hover:bg-expense-soft", active && "bg-surface")}>
      {icon ? <span className="flex shrink-0 items-center text-muted">{icon}</span> : null}
      <span className="min-w-0 flex-1">{children}</span>
      {hint ? <span className="text-xs text-subtle">{hint}</span> : null}
    </button>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">{children}</p>;
}

export function MenuSeparator() {
  return <div className="my-1.5 h-px bg-line" role="separator" />;
}
