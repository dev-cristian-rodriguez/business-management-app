"use client";

import { CalendarDays, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { periodAnchors, periodRange, PERIODS, type Period } from "@/lib/dates";
import { formatDate, formatDayMonth, formatMonth } from "@/lib/format";
import { Button, cn, Field, inputClass } from "./ui/core";
import { Sheet } from "./ui/sheet";

function label(period: Exclude<Period, "rango">, anchor: string, today: string) {
  if (period === "dia") return anchor === today ? "Hoy" : formatDayMonth(anchor);
  if (period === "semana") {
    const { from, to } = periodRange("semana", anchor);
    return from.slice(5, 7) === to.slice(5, 7) ? `${Number(from.slice(8))} - ${formatDayMonth(to)}` : `${formatDayMonth(from)} - ${formatDayMonth(to)}`;
  }
  if (period === "mes") return anchor.slice(0, 4) === today.slice(0, 4) ? formatMonth(anchor) : `${formatMonth(anchor).slice(0, 3)} ${anchor.slice(0, 4)}`;
  return anchor.slice(0, 4);
}

/** Period strip (septiembre · octubre · noviembre · diciembre | 📅) + period filter sheet. */
export function PeriodBar({ basePath, period, anchor, from, to, today, extra = {} }: { basePath: string; period: Period; anchor: string; from: string; to: string; today: string; extra?: Record<string, string> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Period>(period);
  const [desde, setDesde] = useState(from);
  const [hasta, setHasta] = useState(to);
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => active.current?.scrollIntoView({ inline: "center", block: "nearest" }), [anchor, period]);

  const href = (p: Record<string, string>) => `${basePath}?${new URLSearchParams({ ...extra, ...p }).toString()}`;
  const strip = period === "rango" ? null : periodAnchors(period, today);
  const activeAnchor = period === "rango" ? null : periodRange(period, anchor).from;

  function apply() {
    setOpen(false);
    if (kind === "rango") {
      if (!desde || !hasta) return;
      router.replace(href({ periodo: "rango", desde: desde <= hasta ? desde : hasta, hasta: desde <= hasta ? hasta : desde }), { scroll: false });
    } else router.replace(href({ periodo: kind, fecha: today }), { scroll: false });
  }

  return (
    <div className="flex items-center gap-2 bg-brand px-4 pb-3 md:mb-1 md:rounded-2xl md:border md:border-line md:bg-white md:p-2 md:shadow-card">
      <div className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
        {strip ? (
          strip.map((a) => {
            const on = a === activeAnchor;
            return (
              <Link
                key={a}
                ref={on ? active : undefined}
                href={href({ periodo: period, fecha: a })}
                replace
                scroll={false}
                className={cn("shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[15px] transition", on ? "bg-white font-semibold text-ink shadow-sm md:bg-ink md:text-white" : "text-ink/80 hover:bg-black/5")}
              >
                {label(period as Exclude<Period, "rango">, a, today)}
              </Link>
            );
          })
        ) : (
          <span className="rounded-lg bg-white px-3.5 py-1.5 text-[15px] font-semibold md:bg-ink md:text-white">
            {formatDate(from)} — {formatDate(to)}
          </span>
        )}
      </div>
      <span className="h-8 w-px bg-ink/30 md:bg-line" aria-hidden />
      <button type="button" onClick={() => (setKind(period), setOpen(true))} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg hover:bg-black/5" aria-label="Filtrar por fechas">
        <CalendarDays size={24} strokeWidth={2} />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Filtrar por fechas"
        footer={
          <Button size="lg" className="w-full" onClick={apply}>
            Aplicar
          </Button>
        }
      >
        <ul className="grid gap-1">
          {[...PERIODS, { value: "rango" as const, label: "Rango personalizado" }].map((p) => (
            <li key={p.value}>
              <button type="button" onClick={() => setKind(p.value)} className={cn("flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left text-[16px] font-medium transition", kind === p.value ? "bg-brand-soft" : "hover:bg-surface")}>
                {p.label}
                {kind === p.value ? <Check size={20} /> : null}
              </button>
            </li>
          ))}
        </ul>
        {kind === "rango" ? (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Field label="Desde">
              <input type="date" className={inputClass} value={desde} max={today} onChange={(e) => setDesde(e.target.value)} />
            </Field>
            <Field label="Hasta">
              <input type="date" className={inputClass} value={hasta} max={today} onChange={(e) => setHasta(e.target.value)} />
            </Field>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
