import { isDateKey, one, periodRange, todayKey, type Period } from "./dates";

/** Resolves ?period=&date=&from=&to= into a concrete inclusive range. Default: current month. */
export function resolvePeriod(sp: Record<string, string | string[] | undefined>, fallback: Period = "month") {
  const today = todayKey();
  const raw = one(sp.period);
  const period: Period = raw === "day" || raw === "week" || raw === "month" || raw === "year" || raw === "range" ? raw : fallback;
  const date = one(sp.date);
  const anchor = isDateKey(date) ? date : today;
  if (period === "range") {
    const d = one(sp.from);
    const h = one(sp.to);
    if (isDateKey(d) && isDateKey(h) && d <= h) return { period, anchor, from: d, to: h, today };
    return { period: "month" as Period, anchor, ...periodRange("month", anchor), today };
  }
  return { period, anchor, ...periodRange(period, anchor), today };
}

/** Message key (namespace `balance`) of the summary title for a period, e.g. "Monthly balance". */
export function periodTitle(period: Period) {
  return `summary.title.${period}` as const;
}
