"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { parseCOP } from "@/lib/format";
import { cn, inputClass } from "./core";

export function MoneyInput({ value, onChange, large, placeholder = "0", autoFocus, id, className }: { value: number | null; onChange: (v: number | null) => void; large?: boolean; placeholder?: string; autoFocus?: boolean; id?: string; className?: string }) {
  const fmt = useFmt();
  return (
    <div className={cn("relative", className)}>
      <span className={cn("pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-medium text-muted", large && "text-2xl font-semibold text-ink")}>$</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value == null ? "" : fmt.group(value)}
        onChange={(e) => onChange(parseCOP(e.target.value))}
        className={cn(inputClass, "pl-8 tnum", large && "h-16 pl-10 text-3xl font-bold")}
      />
    </div>
  );
}

/** Parses "2,5" / "2.5" with up to 3 decimals. */
export function parseQty(s: string, decimals: boolean): number | null {
  const clean = s.replace(/\s/g, "").replace(",", ".");
  if (!clean) return null;
  const n = Number(clean);
  if (!Number.isFinite(n) || n < 0) return null;
  return decimals ? Math.round(n * 1000) / 1000 : Math.trunc(n);
}
const show = (n: number, sep: string) => String(Math.round(n * 1000) / 1000).replace(".", sep);

/** (−) qty (+) control. Typing is allowed; decimals only when the unit supports it. */
export function Stepper({ value, onChange, min = 0, max, decimals, size = "md", label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; decimals?: boolean; size?: "sm" | "md"; label?: string }) {
  const fmt = useFmt();
  const t = useTranslations("shell.ui");
  const tCommon = useTranslations("common");
  const sep = fmt.locale === "en" ? "." : ",";
  const [draft, setDraft] = useState(show(value, sep));
  // Re-sync the text when the value changes from outside (derived state, no effect).
  const [synced, setSynced] = useState(value);
  if (synced !== value) {
    setSynced(value);
    setDraft(show(value, sep));
  }
  const clamp = (n: number) => Math.max(min, max !== undefined ? Math.min(max, n) : n);
  const commit = (s: string) => {
    const n = parseQty(s, !!decimals);
    const v = clamp(n ?? min);
    onChange(v);
    setDraft(show(v, sep));
  };
  const btn = "flex items-center justify-center rounded-full text-ink transition hover:bg-surface disabled:text-line-strong disabled:hover:bg-transparent";
  return (
    <div className={cn("inline-flex items-center rounded-xl border border-line-strong/80 bg-white", size === "sm" ? "h-11 px-1" : "h-12 px-1.5")}>
      <button type="button" aria-label={t("decrease")} disabled={value <= min} onClick={() => onChange(clamp(Math.round((value - 1) * 1000) / 1000))} className={cn(btn, "h-9 w-9")}>
        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-current">
          <Minus size={13} strokeWidth={3} />
        </span>
      </button>
      <input
        aria-label={label ?? tCommon("quantity")}
        inputMode={decimals ? "decimal" : "numeric"}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commit((e.target as HTMLInputElement).value))}
        className={cn("w-14 bg-transparent text-center font-bold tnum focus:outline-none", size === "sm" ? "text-base" : "text-lg")}
      />
      <button type="button" aria-label={t("increase")} disabled={max !== undefined && value >= max} onClick={() => onChange(clamp(Math.round((value + 1) * 1000) / 1000))} className={cn(btn, "h-9 w-9")}>
        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-current">
          <Plus size={13} strokeWidth={3} />
        </span>
      </button>
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block text-[15px] font-semibold">{label}</span>
        {description ? <span className="block text-sm text-muted">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-income" : "bg-line-strong")}
      >
        <span className={cn("absolute left-0 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
      </button>
    </label>
  );
}

/** Paid / Debt style pill toggle. */
export function PillToggle<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; tone?: "income" | "expense" | "ink" }[] }) {
  return (
    <div role="radiogroup" className="grid rounded-xl border border-line bg-white p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map((o) => {
        const active = o.value === value;
        const tone = o.tone === "expense" ? "bg-expense" : o.tone === "ink" ? "bg-ink" : "bg-income";
        return (
          <button key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)} className={cn("h-10 rounded-lg text-[15px] font-semibold transition", active ? `${tone} text-white shadow-sm` : "text-ink hover:bg-surface")}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: React.ReactNode }[] }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-4 text-sm font-semibold transition", value === o.value ? "border-brand bg-brand text-ink" : "border-line-strong bg-white text-muted hover:text-ink")}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
