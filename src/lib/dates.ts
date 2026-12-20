/**
 * Time helpers. BUSINESS_TZ is the only place the timezone is defined (UI formatting,
 * date maths and SQL all read it). America/Bogota is UTC-5 with no DST since 1993, so
 * calendar days are mapped to fixed-offset instants: a "date key" is `YYYY-MM-DD`
 * and its day spans [key 00:00-05:00, next key 00:00-05:00).
 */

export const BUSINESS_TZ = "America/Bogota";
/** Fixed UTC offset of BUSINESS_TZ (valid because it has no DST). Change both together. */
const OFFSET = "-05:00";
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const keyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: BUSINESS_TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Calendar day (business timezone) of an instant. */
export function keyOf(d: Date = new Date()): string {
  return keyFmt.format(d);
}
export const todayKey = () => keyOf(new Date());

const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: BUSINESS_TZ, hour: "2-digit", hourCycle: "h23" });
/** Hour 0–23 (business timezone) of an instant. */
export const hourOf = (d: Date = new Date()) => Number(hourFmt.format(d));

/** "HH:mm" (24h, business timezone) of an instant. */
export function timeOf(d: Date = new Date()): string {
  return timeFmt.format(d);
}

export function isDateKey(v: unknown): v is string {
  if (typeof v !== "string" || !KEY_RE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
export const isTime = (v: unknown): v is string => typeof v === "string" && TIME_RE.test(v);

/** Instant for a business-timezone date + optional time ("HH:mm"). */
export function atBusinessTime(key: string, time = "00:00"): Date {
  return new Date(`${key}T${time}:00${OFFSET}`);
}
export const dayStart = (key: string) => atBusinessTime(key);
export const dayEnd = (key: string) => atBusinessTime(addDays(key, 1)); // exclusive

/**
 * When a form only gives a date: today → now; a past day → its noon
 * (keeps ordering sensible without inventing a precise time).
 */
export function resolveOccurredAt(key: string, time?: string | null): Date {
  if (time && isTime(time)) return atBusinessTime(key, time);
  return key === todayKey() ? new Date() : atBusinessTime(key, "12:00");
}

function utc(key: string) {
  return new Date(`${key}T00:00:00Z`);
}
function toKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function addDays(key: string, n: number): string {
  const d = utc(key);
  d.setUTCDate(d.getUTCDate() + n);
  return toKey(d);
}
/** First day of the month `n` months away from `key` (used for month anchors). */
export function addMonths(key: string, n: number): string {
  const d = utc(key);
  return toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
}

export type Period = "day" | "week" | "month" | "year" | "range";
/** Labels: messages `balance.period.options.<value>`. */
export const PERIODS: Exclude<Period, "range">[] = ["day", "week", "month", "year"];

/** Inclusive key range for a period anchored at `key`. */
export function periodRange(period: Exclude<Period, "range">, key: string): { from: string; to: string } {
  const d = utc(key);
  switch (period) {
    case "day":
      return { from: key, to: key };
    case "week": {
      const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
      const from = addDays(key, -dow);
      return { from, to: addDays(from, 6) };
    }
    case "month": {
      const from = toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
      const to = toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
      return { from, to };
    }
    case "year":
      return { from: `${d.getUTCFullYear()}-01-01`, to: `${d.getUTCFullYear()}-12-31` };
  }
}

/** Anchors for the period strip, oldest → newest, ending at the period containing today. */
export function periodAnchors(period: Exclude<Period, "range">, today: string): string[] {
  const count = { day: 14, week: 8, month: 12, year: 5 }[period];
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    if (period === "day") out.push(addDays(today, -i));
    else if (period === "week") out.push(periodRange("week", addDays(today, -7 * i)).from);
    else if (period === "month") out.push(addMonths(today, -i));
    else out.push(`${Number(today.slice(0, 4)) - i}-01-01`);
  }
  return out;
}

export function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Next occurrence of a recurring item. Monthly keeps the day of month, clamped to short months (31 → 30/28). */
export function nextOccurrence(key: string, frequency: "WEEKLY" | "BIWEEKLY" | "MONTHLY", anchorDay?: number): string {
  if (frequency === "WEEKLY") return addDays(key, 7);
  if (frequency === "BIWEEKLY") return addDays(key, 14);
  const [y, m, d] = key.split("-").map(Number);
  const day = anchorDay ?? d;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // days in the next month
  return toKey(new Date(Date.UTC(y, m, Math.min(day, last))));
}
