import type { ReactNode } from "react";

export function EmptyState({ title, message, action, compact }: { title: string; message?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center px-6 text-center ${compact ? "py-8" : "py-12"}`}>
      <svg width="120" height="96" viewBox="0 0 120 96" fill="none" aria-hidden>
        <ellipse cx="60" cy="88" rx="44" ry="5" fill="#e2e7ed" />
        <rect x="22" y="14" width="62" height="70" rx="10" fill="#fff" stroke="#16212e" strokeWidth="2.5" />
        <path d="M34 32h38M34 44h38M34 56h22" stroke="#cbd3dc" strokeWidth="3" strokeLinecap="round" />
        <circle cx="86" cy="62" r="17" fill="#ffd23f" stroke="#16212e" strokeWidth="2.5" />
        <path d="M79 62h14M86 55v14" stroke="#16212e" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <p className="mt-4 text-base font-semibold text-ink">{title}</p>
      {message ? <p className="mt-1 max-w-xs text-sm text-muted">{message}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
