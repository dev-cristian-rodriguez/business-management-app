"use client";

import { CalendarDays, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useFmt } from "@/i18n/client";
import { periodAnchors, periodRange, PERIODS, type Period } from "@/lib/dates";
import type { Fmt } from "@/lib/format";
import { Button, cn, Field, inputClass } from "./ui/core";
import { Sheet } from "./ui/sheet";

type T = ReturnType<typeof useTranslations<"balance">>;

function label(period: Exclude<Period, "range">, anchor: string, today: string, t: T, fmt: Fmt, todayLabel: string) {
  if (period === "day") return anchor === today ? todayLabel : fmt.dayMonth(anchor);
  if (period === "week") {
    const { from, to } = periodRange("week", anchor);
    const params = { fromDay: String(Number(from.slice(8))), toDay: String(Number(to.slice(8))), fromDayMonth: fmt.dayMonth(from), toDayMonth: fmt.dayMonth(to) };
    return t(from.slice(5, 7) === to.slice(5, 7) ? "period.weekSameMonth" : "period.weekSpan", params);
  }
  if (period === "month") return anchor.slice(0, 4) === today.slice(0, 4) ? fmt.month(anchor) : `${fmt.month(anchor).slice(0, 3)} ${anchor.slice(0, 4)}`;
  return anchor.slice(0, 4);
}

/** Period strip (September · October · November · December | 📅) + period filter sheet. */
export function PeriodBar({ basePath, period, anchor, from, to, today, extra = {} }: { basePath: string; period: Period; anchor: string; from: string; to: string; today: string; extra?: Record<string, string> }) {
  const router = useRouter();
  const t = useTranslations("balance");
  const tc = useTranslations("common");
  const fmt = useFmt();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Period>(period);
  const [rangeFrom, setRangeFrom] = useState(from);
  const [rangeTo, setRangeTo] = useState(to);
  const active = useRef<HTMLAnchorElement>(null);
  // Braces matter: recent browsers return a Promise from scrollIntoView, and an effect must not return one.
  useEffect(() => {
    active.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [anchor, period]);

  const href = (p: Record<string, string>) => `${basePath}?${new URLSearchParams({ ...extra, ...p }).toString()}`;
  const strip = period === "range" ? null : periodAnchors(period, today);
  const activeAnchor = period === "range" ? null : periodRange(period, anchor).from;

  function apply() {
    setOpen(false);
    if (kind === "range") {
      if (!rangeFrom || !rangeTo) return;
      router.replace(href({ period: "range", from: rangeFrom <= rangeTo ? rangeFrom : rangeTo, to: rangeFrom <= rangeTo ? rangeTo : rangeFrom }), { scroll: false });
    } else router.replace(href({ period: kind, date: today }), { scroll: false });
  }

  return (
    <div className="flex items-center gap-2 bg-brand px-4 pb-3 md:mb-1 md:rounded-2xl md:border md:border-line md:bg-card md:p-2 md:shadow-card">
      <div className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
        {strip ? (
          strip.map((a) => {
            const on = a === activeAnchor;
            return (
              <Link
                key={a}
                ref={on ? active : undefined}
                href={href({ period: period, date: a })}
                replace
                scroll={false}
                className={cn("shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[15px] transition", on ? "bg-card font-semibold text-ink shadow-sm md:bg-inverse md:text-white" : "text-ink/80 hover:bg-black/5")}
              >
                {label(period as Exclude<Period, "range">, a, today, t, fmt, tc("today"))}
              </Link>
            );
          })
        ) : (
          <span className="rounded-lg bg-card px-3.5 py-1.5 text-[15px] font-semibold md:bg-inverse md:text-white">
            {t("period.range", { from: fmt.date(from), to: fmt.date(to) })}
          </span>
        )}
      </div>
      <span className="h-8 w-px bg-black/30 md:bg-line" aria-hidden />
      <button type="button" onClick={() => (setKind(period), setOpen(true))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-black/5" aria-label={t("period.filter")}>
        <CalendarDays size={24} strokeWidth={2} />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("period.filter")}
        footer={
          <Button size="lg" className="w-full" onClick={apply}>
            {t("period.apply")}
          </Button>
        }
      >
        <ul className="grid gap-1">
          {[...PERIODS, "range" as const].map((p) => (
            <li key={p}>
              <button type="button" onClick={() => setKind(p)} className={cn("flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left text-[16px] font-medium transition", kind === p ? "bg-brand-soft" : "hover:bg-surface")}>
                {t(`period.options.${p}`)}
                {kind === p ? <Check size={20} /> : null}
              </button>
            </li>
          ))}
        </ul>
        {kind === "range" ? (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label={t("period.from")}>
              <input type="date" className={inputClass} value={rangeFrom} max={today} onChange={(e) => setRangeFrom(e.target.value)} />
            </Field>
            <Field label={t("period.to")}>
              <input type="date" className={inputClass} value={rangeTo} max={today} onChange={(e) => setRangeTo(e.target.value)} />
            </Field>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
