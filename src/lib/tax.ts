/**
 * Colombian IVA helpers. Prices in the app always INCLUDE IVA, so the tax is extracted from the
 * gross amount: base = round(gross × 100 / (100 + rate)), iva = gross − base. Integer COP.
 */

/** IVA rates offered for products (percent): exempt, reduced, general. */
export const TAX_RATES = [0, 5, 19] as const;
export type TaxRate = (typeof TAX_RATES)[number];

export const isTaxRate = (v: unknown): v is TaxRate => typeof v === "number" && (TAX_RATES as readonly number[]).includes(v);

/** Splits a gross (IVA-included) amount into taxable base + IVA. */
export function splitTax(gross: number, rate: number): { base: number; tax: number } {
  if (rate <= 0 || gross === 0) return { base: gross, tax: 0 };
  const base = Math.round((gross * 100) / (100 + rate));
  return { base, tax: gross - base };
}

export type TaxLine = { rate: number; gross: number; base: number; tax: number };

/**
 * IVA breakdown of a sale grouped by rate (ascending). A sale-level discount is spread across
 * the rate groups in proportion to their gross amount (largest remainder, so the groups add up
 * exactly to `sum(subtotals) − discount`) before extracting the tax.
 */
export function taxBreakdown(items: { subtotal: number; taxRate: number }[], discount = 0): TaxLine[] {
  const groups = new Map<number, number>();
  for (const i of items) groups.set(i.taxRate, (groups.get(i.taxRate) ?? 0) + i.subtotal);
  const rates = [...groups.keys()].sort((a, b) => a - b);
  const total = rates.reduce((s, r) => s + groups.get(r)!, 0);
  if (!rates.length || total <= 0) return [];

  const off = Math.min(Math.max(0, discount), total);
  const exact = rates.map((r) => (off * groups.get(r)!) / total);
  const shares = exact.map(Math.floor);
  let left = off - shares.reduce((a, b) => a + b, 0);
  // Hand the leftover pesos to the groups with the largest fractional parts.
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    shares[i] += 1;
    left -= 1;
  }

  return rates.map((rate, i) => {
    const gross = groups.get(rate)! - shares[i];
    return { rate, gross, ...splitTax(gross, rate) };
  });
}

/** Sum of base and IVA across a breakdown. */
export function taxTotals(lines: TaxLine[]) {
  return lines.reduce((s, l) => ({ gross: s.gross + l.gross, base: s.base + l.base, tax: s.tax + l.tax }), { gross: 0, base: 0, tax: 0 });
}

/** True when the breakdown is worth printing (some line actually carries IVA). */
export const hasTax = (lines: TaxLine[]) => lines.some((l) => l.tax > 0);
