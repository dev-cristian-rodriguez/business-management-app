"use client";

import { useId, useState } from "react";
import { useFmt } from "@/i18n/client";
import { cn } from "./core";

/**
 * Small SVG charts (no chart library). Colors come from theme tokens, so they follow dark mode.
 * Values are COP integers; labels arrive already translated from the caller.
 */

/** Rounded "nice" axis maximum and step for `max` split into ~4 intervals. */
function niceScale(max: number, ticks = 4) {
  if (max <= 0) return { top: ticks, step: 1 };
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return { top: step * ticks, step };
}

/** Short money for axes: $1.2M, $350K (the "$" sign the app uses for COP, in every language). */
export function compactCop(v: number, locale: string) {
  return `$${new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(v)}`;
}

export type DualPoint = { label: string; /** Long label for the tooltip (e.g. "Mon, Dec 14"). */ title?: string; income: number; expense: number; highlight?: boolean };

/** Grouped income/expense bars with a y-axis, gridlines and a hover tooltip. */
export function DualBarChart({ data, height = 240, incomeLabel, expenseLabel, className }: { data: DualPoint[]; height?: number; incomeLabel: string; expenseLabel: string; className?: string }) {
  const fmt = useFmt();
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = height;
  const pad = { l: 56, r: 12, t: 12, b: 28 };
  const max = Math.max(0, ...data.map((d) => Math.max(d.income, d.expense)));
  const { top, step } = niceScale(max);
  const plotH = H - pad.t - pad.b;
  const plotW = W - pad.l - pad.r;
  const slot = plotW / Math.max(1, data.length);
  const bw = Math.min(22, slot * 0.3);
  const y = (v: number) => pad.t + plotH - (v / top) * plotH;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const hp = hover != null ? data[hover] : null;

  return (
    <div className={cn("relative", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${incomeLabel} / ${expenseLabel}`} onMouseLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeDasharray={v === 0 ? undefined : "3 4"} />
            <text x={pad.l - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--color-subtle)">
              {compactCop(v, fmt.locale)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad.l + slot * i + slot / 2;
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect x={pad.l + slot * i} y={pad.t} width={slot} height={plotH} fill={hover === i ? "var(--color-surface)" : "transparent"} />
              <rect x={cx - bw - 2} y={y(d.income)} width={bw} height={Math.max(0, y(0) - y(d.income))} rx="4" fill="var(--color-income)" opacity={hover == null || hover === i ? 1 : 0.55} />
              <rect x={cx + 2} y={y(d.expense)} width={bw} height={Math.max(0, y(0) - y(d.expense))} rx="4" fill="var(--color-expense)" opacity={hover == null || hover === i ? 0.85 : 0.45} />
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11.5" fontWeight={d.highlight ? 700 : 500} fill={d.highlight ? "var(--color-ink)" : "var(--color-muted)"}>
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      {hp ? (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-44 -translate-x-1/2 rounded-xl border border-line bg-card px-3 py-2 text-xs shadow-popover"
          style={{ left: `${((pad.l + slot * (hover ?? 0) + slot / 2) / W) * 100}%` }}
        >
          <p className="mb-1 font-semibold text-ink">{hp.title ?? hp.label}</p>
          <p className="flex items-center justify-between gap-4 text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-income" />
              {incomeLabel}
            </span>
            <span className="font-semibold text-ink tnum">{fmt.cop(hp.income)}</span>
          </p>
          <p className="flex items-center justify-between gap-4 text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-expense" />
              {expenseLabel}
            </span>
            <span className="font-semibold text-ink tnum">{fmt.cop(hp.expense)}</span>
          </p>
        </div>
      ) : null}
      <div className="mt-1 flex items-center justify-end gap-4 px-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-income" />
          {incomeLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-expense" />
          {expenseLabel}
        </span>
      </div>
    </div>
  );
}

export type Slice = { label: string; value: number };
/** Categorical palette (theme tokens), in order. */
export const SLICE_COLORS = ["var(--color-income)", "var(--color-info)", "var(--color-brand-strong)", "var(--color-violet)", "var(--color-expense)", "var(--color-warn)", "var(--color-subtle)"];

/** Donut with the total in the middle and a legend with amounts and shares. */
export function Donut({ slices, centerLabel, size = 168, className }: { slices: Slice[]; centerLabel: string; size?: number; className?: string }) {
  const fmt = useFmt();
  const [hover, setHover] = useState<number | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = 15.9155; // circumference 100
  let offset = 25; // start at 12 o'clock
  const shown = hover != null ? slices[hover] : null;
  return (
    <div className={cn("flex flex-col items-center gap-5 sm:flex-row sm:items-center", className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-0" role="img" aria-label={centerLabel}>
          <circle cx="21" cy="21" r={r} fill="none" stroke="var(--color-line)" strokeWidth="5" />
          {total > 0
            ? slices.map((s, i) => {
                const pct = (s.value / total) * 100;
                const el = (
                  <circle
                    key={i}
                    cx="21"
                    cy="21"
                    r={r}
                    fill="none"
                    stroke={SLICE_COLORS[i % SLICE_COLORS.length]}
                    strokeWidth={hover === i ? 6.5 : 5}
                    strokeDasharray={`${Math.max(0, pct - 0.6)} ${100 - Math.max(0, pct - 0.6)}`}
                    strokeDashoffset={offset}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    className="transition-[stroke-width]"
                  />
                );
                offset -= pct;
                return el;
              })
            : null}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="max-w-[70%] truncate text-[11px] font-medium text-muted">{shown ? shown.label : centerLabel}</span>
          <span className="text-[15px] font-bold tnum">{fmt.cop(shown ? shown.value : total)}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2">
        {slices.map((s, i) => (
          <li key={i} className={cn("flex items-center gap-2 rounded-lg px-1.5 py-1 text-sm transition", hover === i && "bg-surface")} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SLICE_COLORS[i % SLICE_COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate">{s.label}</span>
            <span className="font-semibold tnum">{fmt.cop(s.value)}</span>
            <span className="w-10 text-right text-xs text-muted tnum">{total ? Math.round((s.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tiny trend line (no axes) for KPI cards. */
export function Sparkline({ values, tone = "income", className }: { values: number[]; tone?: "income" | "expense" | "info"; className?: string }) {
  const id = useId();
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - ((v - min) / span) * 24]);
  const line = pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const color = `var(--color-${tone})`;
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={cn("h-8 w-full", className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,30 ${line} 100,30`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
