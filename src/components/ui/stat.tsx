import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./core";

type Tone = "neutral" | "income" | "expense" | "info" | "warn" | "violet" | "brand";
const ICON_TONE: Record<Tone, string> = {
  neutral: "bg-surface text-muted",
  income: "bg-income-soft text-income",
  expense: "bg-expense-soft text-expense",
  info: "bg-info-soft text-info",
  warn: "bg-warn-soft text-warn",
  violet: "bg-violet-soft text-violet",
  brand: "bg-brand-soft text-ink",
};

/**
 * KPI card: label, big value, optional change against the previous period. `delta` is a
 * percentage (null = no comparison); `goodWhen` says which direction is good (expenses: down).
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  valueClass,
  delta,
  deltaLabel,
  goodWhen = "up",
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  tone?: Tone;
  valueClass?: string;
  delta?: number | null;
  deltaLabel?: string;
  goodWhen?: "up" | "down";
  hint?: ReactNode;
  className?: string;
}) {
  const up = (delta ?? 0) >= 0;
  const good = delta == null || delta === 0 ? null : up === (goodWhen === "up");
  return (
    <div className={cn("flex flex-col rounded-2xl border border-line bg-card p-5 shadow-card", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon ? (
          <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", ICON_TONE[tone])} aria-hidden>
            <Icon size={18} />
          </span>
        ) : null}
      </div>
      <p className={cn("mt-2 text-[26px] font-bold leading-tight tracking-tight tnum", valueClass)}>{value}</p>
      {delta != null || hint ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {delta != null ? (
            <span className={cn("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tnum", good === null ? "bg-surface text-muted" : good ? "bg-income-soft text-income" : "bg-expense-soft text-expense")}>
              {up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
              {Math.abs(delta)}%
            </span>
          ) : null}
          {deltaLabel && delta != null ? <span className="text-muted">{deltaLabel}</span> : null}
          {hint ? <span className="text-muted">{hint}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

/** % change from `prev` to `cur`, rounded; null when there is nothing to compare against. */
export function percentChange(cur: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / Math.abs(prev)) * 100);
}
