/**
 * es-CO formatting, implemented by hand so server and browser render identically:
 * `$201.000`, `-$80.000`, `19 dic 2026`, `07 dic - 02:10 p.m.`, `2,5 kg`.
 */
import { keyOf, timeOf } from "./dates";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const WEEKDAYS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

export function groupThousands(value: number): string {
  return Math.abs(Math.trunc(value))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatCOP(value: number): string {
  return `${value < 0 ? "-" : ""}$${groupThousands(value)}`;
}

/** "201.000" / "$ 201000" → 201000 */
export function parseCOP(input: string): number | null {
  const digits = input.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

/** Quantity with up to 3 decimals, es-CO style: 2.5 → "2,5", 1200 → "1.200". */
export function formatQty(q: number): string {
  const neg = q < 0;
  const [int, dec] = Math.abs(Math.round(q * 1000) / 1000)
    .toString()
    .split(".");
  return `${neg ? "-" : ""}${groupThousands(Number(int))}${dec ? `,${dec}` : ""}`;
}

type DateLike = Date | string;
function partsOfKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m: m - 1, d, weekday };
}
function keyFrom(v: DateLike) {
  return typeof v === "string" && v.length === 10 ? v : keyOf(new Date(v));
}

/** "19 dic 2026" */
export function formatDate(v: DateLike) {
  const p = partsOfKey(keyFrom(v));
  return `${String(p.d).padStart(2, "0")} ${MONTHS_SHORT[p.m]} ${p.y}`;
}
/** "19 dic" */
export function formatDayMonth(v: DateLike) {
  const p = partsOfKey(keyFrom(v));
  return `${p.d} ${MONTHS_SHORT[p.m]}`;
}
/** "19 diciembre" */
export function formatDayMonthLong(v: DateLike) {
  const p = partsOfKey(keyFrom(v));
  return `${p.d} ${MONTHS[p.m]}`;
}
export function formatWeekday(v: DateLike) {
  return WEEKDAYS[partsOfKey(keyFrom(v)).weekday];
}
export function formatMonth(v: DateLike) {
  return MONTHS[partsOfKey(keyFrom(v)).m];
}
export function formatMonthYear(v: DateLike) {
  const p = partsOfKey(keyFrom(v));
  return `${MONTHS[p.m]} ${p.y}`;
}

/** "02:10 p.m." */
export function formatTime(d: Date | string) {
  const [h, m] = timeOf(new Date(d)).split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
}
/** "07 de dic - 02:10 p.m." */
export function formatShortDateTime(d: Date | string) {
  const p = partsOfKey(keyOf(new Date(d)));
  return `${String(p.d).padStart(2, "0")} de ${MONTHS_SHORT[p.m]} - ${formatTime(d)}`;
}
/** "02:10 p.m. | 07 dic 2026" */
export function formatLongDateTime(d: Date | string) {
  return `${formatTime(d)} | ${formatDate(new Date(d))}`;
}

export function initials(name: string) {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (!w.length) return "?";
  return ((w[0][0] ?? "") + (w.length > 1 ? w[1][0] : (w[0][1] ?? ""))).toUpperCase();
}

export function plural(n: number, one: string, many: string) {
  return `${formatQty(n)} ${n === 1 ? one : many}`;
}
