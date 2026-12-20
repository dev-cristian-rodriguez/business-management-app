import { ArrowLeft, Info } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { formatCOP, initials } from "@/lib/format";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("rounded-2xl border border-line bg-card shadow-card", className)} {...p} />;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="text-[15px] font-semibold text-ink">{children}</h2>
      {action}
    </div>
  );
}

type Tone = "neutral" | "income" | "expense" | "brand" | "warn" | "info" | "dark";
const BADGE: Record<Tone, string> = {
  neutral: "bg-surface text-muted ring-line",
  income: "bg-income-soft text-income ring-income/15",
  expense: "bg-expense-soft text-expense ring-expense/15",
  brand: "bg-brand-soft text-ink ring-brand-strong/40",
  warn: "bg-warn-soft text-warn ring-warn/20",
  info: "bg-info-soft text-info ring-info/20",
  dark: "bg-inverse text-white ring-inverse",
};
export function Badge({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: Tone }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset", BADGE[tone], className)} {...p} />;
}
export function CountBadge({ n, tone = "income" }: { n: number; tone?: "income" | "expense" | "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-sm font-bold tnum",
        tone === "income" ? "bg-income-soft text-income" : tone === "expense" ? "bg-expense-soft text-expense" : "bg-surface text-muted",
      )}
    >
      {n}
    </span>
  );
}

type Variant = "primary" | "brand" | "income" | "expense" | "outline" | "ghost" | "danger" | "soft";
const BTN: Record<Variant, string> = {
  primary: "bg-inverse text-white hover:bg-inverse-soft disabled:bg-line disabled:text-subtle",
  brand: "bg-brand text-ink hover:bg-brand-strong disabled:bg-line disabled:text-subtle",
  income: "bg-income text-white hover:brightness-110 disabled:bg-line disabled:text-subtle",
  expense: "bg-expense text-white hover:brightness-110 disabled:bg-line disabled:text-subtle",
  outline: "border border-ink/80 bg-card text-ink hover:bg-surface disabled:border-line disabled:text-subtle",
  ghost: "text-ink hover:bg-surface",
  danger: "border border-expense/30 bg-expense-soft text-expense hover:bg-expense/10",
  soft: "bg-surface text-ink hover:bg-line",
};
type Size = "sm" | "md" | "lg";
const SIZE: Record<Size, string> = { sm: "h-9 px-3 text-sm rounded-lg", md: "h-11 px-4 text-[15px] rounded-xl", lg: "h-[52px] px-5 text-base rounded-xl" };
export function buttonClass(v: Variant = "primary", s: Size = "md", extra?: string) {
  return cn("inline-flex select-none items-center justify-center gap-2 font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:active:scale-100", SIZE[s], BTN[v], extra);
}
export function Button({ variant, size, className, type = "button", ...p }: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...p} />;
}
export function ButtonLink({ variant, size, className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...p} />;
}

export const inputClass =
  "h-12 w-full rounded-xl border border-line-strong/80 bg-card px-4 text-[15px] text-ink placeholder:text-subtle transition focus:border-ink focus:outline-none focus:ring-4 focus:ring-brand/30 disabled:bg-surface disabled:text-subtle";

export function Field({ label, required, hint, error, children, className }: { label: string; required?: boolean; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
        {required ? <span className="ml-0.5 text-expense">*</span> : null}
      </span>
      {children}
      {error ? <span className="mt-1.5 block text-xs font-medium text-expense">{error}</span> : hint ? <span className="mt-1.5 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function InfoBanner({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium", tone === "info" ? "border-info/40 bg-info-soft text-info" : "border-warn/30 bg-warn-soft text-warn")}>
      <Info size={20} className="mt-px shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="rounded-xl bg-expense-soft px-4 py-3 text-sm font-medium text-expense">{children}</p>;
}

const AVATAR = [
  "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-300",
  "bg-violet-100 text-violet-900 dark:bg-violet-400/15 dark:text-violet-300",
  "bg-orange-100 text-orange-900 dark:bg-orange-400/15 dark:text-orange-300",
  "bg-teal-100 text-teal-900 dark:bg-teal-400/15 dark:text-teal-300",
];
export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const h = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        AVATAR[h % AVATAR.length],
        size === "lg" ? "h-14 w-14 text-lg" : size === "sm" ? "h-8 w-8 text-xs" : "h-11 w-11 text-sm",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function Money({ value, tone, className, signed }: { value: number; tone?: "income" | "expense" | "auto" | "muted"; className?: string; signed?: boolean }) {
  const l = useLocale();
  const color = tone === "income" ? "text-income" : tone === "expense" ? "text-expense" : tone === "muted" ? "text-subtle" : tone === "auto" ? (value < 0 ? "text-expense" : "text-income") : "";
  return <span className={cn("tnum", color, className)}>{signed && value > 0 ? "+" : ""}{formatCOP(value, isLocale(l) ? l : DEFAULT_LOCALE)}</span>;
}

/** Back-arrow page header used by flow/detail screens (yellow bar on mobile). */
export function FlowHeader({ title, back, action }: { title: string; back: string; action?: ReactNode }) {
  const t = useTranslations("common");
  return (
    <header className="sticky top-0 z-30 bg-brand md:static md:bg-transparent print:hidden">
      <div className="flex h-16 items-center gap-2 px-2 md:h-auto md:px-0 md:pb-2 md:pt-7">
        <Link href={back} className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-black/5 md:h-9 md:w-9 md:rounded-xl md:border md:border-line md:bg-card md:shadow-card md:hover:bg-surface" aria-label={t("back")}>
          <ArrowLeft size={22} className="md:size-[18px]" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold md:text-2xl md:tracking-tight">{title}</h1>
        {action}
      </div>
    </header>
  );
}

export function PageBody({ className, ...p }: ComponentProps<"div">) {
  return <div className={cn("flex flex-1 flex-col px-4 pb-6 pt-4 md:px-0", className)} {...p} />;
}

/** Bottom action bar that sticks above the mobile nav / screen edge. */
export function StickyFooter({ children, withNav }: { children: ReactNode; withNav?: boolean }) {
  return (
    <div className={cn("sticky z-20 -mx-4 mt-auto border-t border-line/70 bg-surface/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:px-0 md:backdrop-blur-none print:hidden", withNav ? "bottom-16 md:bottom-0" : "bottom-0")}>
      {children}
    </div>
  );
}

/** "[N] Confirm   $15,000 >" — the dark summary button from the sale flow. */
export function SummaryButton({ count, label, amount, disabled, busy, onClick, type = "button" }: { count?: number; label: string; amount: string; disabled?: boolean; busy?: boolean; onClick?: () => void; type?: "button" | "submit" }) {
  const t = useTranslations("common");
  return (
    <button
      type={type}
      disabled={disabled || busy}
      onClick={onClick}
      className="flex h-14 w-full items-center gap-3 rounded-xl bg-inverse px-3 text-white shadow-float transition hover:bg-inverse-soft active:scale-[0.995] disabled:bg-line disabled:text-subtle disabled:shadow-none"
    >
      {count !== undefined ? <span className="flex h-9 min-w-9 items-center justify-center rounded-lg bg-white/15 px-2 text-base font-bold tnum">{count}</span> : null}
      <span className="flex-1 text-left text-[17px] font-semibold">{busy ? t("saving") : label}</span>
      <span className="text-[17px] font-bold tnum">{amount}</span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
        <path d="m9 18 6-6-6-6" />
      </svg>
    </button>
  );
}
