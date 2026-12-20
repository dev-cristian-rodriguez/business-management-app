"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "./core";

/**
 * Bottom sheet on mobile. On desktop: a centered dialog, or with `side="right"` a full-height
 * panel sliding in from the right (details you read while keeping the page in view).
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  side = "center",
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: "center" | "right";
  /** Wider dialog on desktop (forms with two columns). */
  wide?: boolean;
}) {
  const id = useId();
  const t = useTranslations("common");
  const panel = useRef<HTMLDivElement>(null);
  // Keep the latest onClose without re-running the effect: callers pass inline arrows,
  // and re-running would re-focus the panel on every parent render (stealing input focus).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const restore = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
      if (e.key !== "Tab" || !panel.current) return;
      // Focus trap: keep Tab cycling inside the dialog.
      const f = panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      restore?.focus?.({ preventScroll: true });
    };
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className={cn("fixed inset-0 z-[70] flex items-end justify-center", side === "right" ? "md:items-stretch md:justify-end" : "md:items-center md:p-6")}>
      <div className="absolute inset-0 animate-fade-in bg-black/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? id : undefined}
        className={cn(
          "relative flex max-h-[92dvh] w-full max-w-md animate-sheet-up flex-col rounded-t-[28px] bg-card shadow-2xl outline-none",
          side === "right"
            ? "md:max-h-none md:h-dvh md:max-w-[480px] md:animate-drawer-in md:rounded-none md:border-l md:border-line"
            : cn("md:animate-pop md:rounded-3xl", wide ? "md:max-w-2xl" : "md:max-w-lg"),
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line md:hidden" aria-hidden />
        {title ? (
          <div className={cn("flex items-start gap-3 px-5 pb-2 pt-4", side === "right" && "md:border-b md:border-line md:px-6 md:pb-4 md:pt-5")}>
            <div className="min-w-0 flex-1">
              <h2 id={id} className="text-xl font-bold tracking-tight">
                {title}
              </h2>
              {subtitle ? <p className="mt-1 text-[15px] text-muted">{subtitle}</p> : null}
            </div>
            <button type="button" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-muted transition hover:bg-line hover:text-ink" aria-label={t("close")}>
              <X size={16} strokeWidth={2.75} />
            </button>
          </div>
        ) : null}
        <div className={cn("thin-scrollbar overflow-y-auto px-5 pb-5 pt-2", side === "right" && "md:flex-1 md:px-6")}>{children}</div>
        {footer ? <div className="border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
