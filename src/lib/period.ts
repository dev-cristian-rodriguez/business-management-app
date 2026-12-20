import { isDateKey, one, periodRange, todayKey, type Period } from "./dates";

/** Resolves ?periodo=&fecha=&desde=&hasta= into a concrete inclusive range. Default: current month. */
export function resolvePeriod(sp: Record<string, string | string[] | undefined>, fallback: Period = "mes") {
  const today = todayKey();
  const raw = one(sp.periodo);
  const period: Period = raw === "dia" || raw === "semana" || raw === "mes" || raw === "anio" || raw === "rango" ? raw : fallback;
  const fecha = one(sp.fecha);
  const anchor = isDateKey(fecha) ? fecha : today;
  if (period === "rango") {
    const d = one(sp.desde);
    const h = one(sp.hasta);
    if (isDateKey(d) && isDateKey(h) && d <= h) return { period, anchor, from: d, to: h, today };
    return { period: "mes" as Period, anchor, ...periodRange("mes", anchor), today };
  }
  return { period, anchor, ...periodRange(period, anchor), today };
}

/** Message key (namespace `balance`) of the summary title for a period, e.g. "Monthly balance". */
export function periodTitle(period: Period) {
  return `summary.title.${period}` as const;
}
