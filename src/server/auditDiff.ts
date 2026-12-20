import "server-only";
import { Prisma } from "@prisma/client";

export type Change = { from: Prisma.JsonValue; to: Prisma.JsonValue };

/** Decimal → number, Date → ISO string, undefined → null: values that fit in an audit JSON snapshot. */
export function jsonValue(v: unknown): Prisma.JsonValue {
  if (v === undefined || v === null) return null;
  if (v instanceof Prisma.Decimal) return v.toNumber();
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
  return JSON.parse(JSON.stringify(v)) as Prisma.JsonValue;
}

/**
 * `{field: {from, to}}` for every key of `patch` whose value really differs from `before`
 * (keys absent from the patch are untouched and skipped). Used by audit entries of updates.
 */
export function diffFields(before: Record<string, unknown>, patch: Record<string, unknown>): Record<string, Change> {
  const out: Record<string, Change> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    const from = jsonValue(before[k]);
    const to = jsonValue(v);
    if (JSON.stringify(from) !== JSON.stringify(to)) out[k] = { from, to };
  }
  return out;
}

/** Full JSON snapshot of a record (for deletions). */
export function snapshot(record: Record<string, unknown>): Prisma.InputJsonObject {
  return Object.fromEntries(Object.entries(record).map(([k, v]) => [k, jsonValue(v)])) as Prisma.InputJsonObject;
}
