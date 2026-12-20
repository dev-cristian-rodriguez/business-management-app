/**
 * Locale-aware formatting, implemented by hand so server and browser render identically
 * (no Intl/ICU differences between Node and browsers):
 *
 *   en  $201,000   Dec 19, 2026   02:10 PM   2.5 kg
 *   es  $201.000   19 dic 2026    02:10 p.m. 2,5 kg
 *   pt  $201.000   19 dez 2026    14:10      2,5 kg
 *
 * Money is COP (integer pesos) in every language; only grouping/decimal separators change.
 * Components get a bound formatter: `useFmt()` (client) or `await getFmt()` (server).
 */
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { keyOf, timeOf } from "./dates";

type Table = {
  months: string[];
  monthsShort: string[];
  weekdays: string[];
  group: string;
  decimal: string;
  date: (d: string, m: string, y: number) => string;
  dayMonth: (d: number, m: string) => string;
  shortDateTime: (d: string, m: string, time: string) => string;
  time: (h: number, m: number) => string;
};

const pad = (n: number) => String(n).padStart(2, "0");
const ampm = (h: number, m: number, am: string, pm: string) => `${pad(h % 12 === 0 ? 12 : h % 12)}:${pad(m)} ${h < 12 ? am : pm}`;

const TABLES: Record<Locale, Table> = {
  en: {
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    monthsShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    group: ",",
    decimal: ".",
    date: (d, m, y) => `${m} ${d}, ${y}`,
    dayMonth: (d, m) => `${m} ${d}`,
    shortDateTime: (d, m, time) => `${m} ${d} - ${time}`,
    time: (h, m) => ampm(h, m, "AM", "PM"),
  },
  es: {
    months: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    monthsShort: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
    weekdays: ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"],
    group: ".",
    decimal: ",",
    date: (d, m, y) => `${d} ${m} ${y}`,
    dayMonth: (d, m) => `${d} ${m}`,
    shortDateTime: (d, m, time) => `${d} de ${m} - ${time}`,
    time: (h, m) => ampm(h, m, "a.m.", "p.m."),
  },
  pt: {
    months: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
    monthsShort: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
    weekdays: ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"],
    group: ".",
    decimal: ",",
    date: (d, m, y) => `${d} ${m} ${y}`,
    dayMonth: (d, m) => `${d} ${m}`,
    shortDateTime: (d, m, time) => `${d} de ${m} - ${time}`,
    time: (h, m) => `${pad(h)}:${pad(m)}`,
  },
};

type DateLike = Date | string;
function partsOfKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m: m - 1, d, weekday };
}
function keyFrom(v: DateLike) {
  return typeof v === "string" && v.length === 10 ? v : keyOf(new Date(v));
}

export function groupThousands(value: number, locale: Locale = DEFAULT_LOCALE): string {
  return Math.abs(Math.trunc(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, TABLES[locale].group);
}

/** "$201,000" (en) / "$201.000" (es, pt); negatives as "-$80.000". */
export function formatCOP(value: number, locale: Locale = DEFAULT_LOCALE): string {
  return `${value < 0 ? "-" : ""}$${groupThousands(value, locale)}`;
}

/** "201.000" / "$ 201,000" → 201000 (digits only, any locale). */
export function parseCOP(input: string): number | null {
  const digits = input.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

/** Quantity with up to 3 decimals: 2.5 → "2.5" (en) / "2,5" (es, pt). */
export function formatQty(q: number, locale: Locale = DEFAULT_LOCALE): string {
  const neg = q < 0;
  const [int, dec] = Math.abs(Math.round(q * 1000) / 1000)
    .toString()
    .split(".");
  return `${neg ? "-" : ""}${groupThousands(Number(int), locale)}${dec ? `${TABLES[locale].decimal}${dec}` : ""}`;
}

/** "Dec 19, 2026" / "19 dic 2026" */
export function formatDate(v: DateLike, locale: Locale = DEFAULT_LOCALE) {
  const p = partsOfKey(keyFrom(v));
  const t = TABLES[locale];
  return t.date(pad(p.d), t.monthsShort[p.m], p.y);
}
/** "Dec 19" / "19 dic" */
export function formatDayMonth(v: DateLike, locale: Locale = DEFAULT_LOCALE) {
  const p = partsOfKey(keyFrom(v));
  return TABLES[locale].dayMonth(p.d, TABLES[locale].monthsShort[p.m]);
}
/** "December 19" / "19 diciembre" */
export function formatDayMonthLong(v: DateLike, locale: Locale = DEFAULT_LOCALE) {
  const p = partsOfKey(keyFrom(v));
  return TABLES[locale].dayMonth(p.d, TABLES[locale].months[p.m]);
}
export function formatWeekday(v: DateLike, locale: Locale = DEFAULT_LOCALE) {
  return TABLES[locale].weekdays[partsOfKey(keyFrom(v)).weekday];
}
export function formatMonth(v: DateLike, locale: Locale = DEFAULT_LOCALE) {
  return TABLES[locale].months[partsOfKey(keyFrom(v)).m];
}
export function formatMonthYear(v: DateLike, locale: Locale = DEFAULT_LOCALE) {
  const p = partsOfKey(keyFrom(v));
  return `${TABLES[locale].months[p.m]} ${p.y}`;
}

/** "02:10 PM" / "02:10 p.m." / "14:10" (business time zone). */
export function formatTime(d: Date | string, locale: Locale = DEFAULT_LOCALE) {
  const [h, m] = timeOf(new Date(d)).split(":").map(Number);
  return TABLES[locale].time(h, m);
}
/** "Dec 07 - 02:10 PM" / "07 de dic - 02:10 p.m." */
export function formatShortDateTime(d: Date | string, locale: Locale = DEFAULT_LOCALE) {
  const p = partsOfKey(keyOf(new Date(d)));
  return TABLES[locale].shortDateTime(pad(p.d), TABLES[locale].monthsShort[p.m], formatTime(d, locale));
}
/** "02:10 PM | Dec 07, 2026" */
export function formatLongDateTime(d: Date | string, locale: Locale = DEFAULT_LOCALE) {
  return `${formatTime(d, locale)} | ${formatDate(new Date(d), locale)}`;
}

export function initials(name: string) {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "?";
  return ((w[0][0] ?? "") + (w.length > 1 ? w[1][0] : (w[0][1] ?? ""))).toUpperCase();
}

/** All formatters bound to one locale. */
export function createFormatter(locale: Locale) {
  return {
    locale,
    cop: (v: number) => formatCOP(v, locale),
    qty: (q: number) => formatQty(q, locale),
    group: (v: number) => groupThousands(v, locale),
    date: (v: DateLike) => formatDate(v, locale),
    dayMonth: (v: DateLike) => formatDayMonth(v, locale),
    dayMonthLong: (v: DateLike) => formatDayMonthLong(v, locale),
    weekday: (v: DateLike) => formatWeekday(v, locale),
    month: (v: DateLike) => formatMonth(v, locale),
    monthYear: (v: DateLike) => formatMonthYear(v, locale),
    time: (d: Date | string) => formatTime(d, locale),
    shortDateTime: (d: Date | string) => formatShortDateTime(d, locale),
    longDateTime: (d: Date | string) => formatLongDateTime(d, locale),
  };
}
export type Fmt = ReturnType<typeof createFormatter>;
