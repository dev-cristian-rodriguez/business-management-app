import type { ReactNode } from "react";
import { cn } from "./core";

/** Friendly empty list: illustration (theme colors), title, message and an optional action. */
export function EmptyState({ title, message, action, compact }: { title: string; message?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center px-6 text-center", compact ? "py-8" : "py-14")}>
      <svg width={compact ? 96 : 132} height={compact ? 76 : 104} viewBox="0 0 132 104" fill="none" aria-hidden>
        <ellipse cx="66" cy="96" rx="48" ry="5" fill="var(--color-line)" />
        <rect x="30" y="22" width="60" height="66" rx="10" fill="var(--color-surface)" stroke="var(--color-line-strong)" strokeWidth="2" transform="rotate(-6 60 55)" />
        <rect x="38" y="14" width="62" height="72" rx="11" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="2.2" />
        <rect x="48" y="28" width="30" height="5" rx="2.5" fill="var(--color-ink)" opacity="0.85" />
        <path d="M48 44h40M48 54h40M48 64h24" stroke="var(--color-line-strong)" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="98" cy="70" r="16" fill="var(--color-brand)" stroke="var(--color-ink)" strokeWidth="2.2" />
        <path d="M91 70h14M98 63v14" stroke="#16212e" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="26" cy="30" r="3" fill="var(--color-brand)" />
        <circle cx="112" cy="26" r="2.5" fill="var(--color-info)" opacity="0.7" />
        <path d="M20 58l4 4m0-4l-4 4" stroke="var(--color-subtle)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <p className="mt-4 text-base font-semibold text-ink">{title}</p>
      {message ? <p className="mt-1 max-w-sm text-sm text-muted">{message}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
