import { describe, expect, it } from "vitest";
import { hasTax, isTaxRate, splitTax, taxBreakdown, taxTotals } from "@/lib/tax";

describe("splitTax", () => {
  it("extracts IVA from an IVA-included price", () => {
    expect(splitTax(11_900, 19)).toEqual({ base: 10_000, tax: 1_900 });
    expect(splitTax(10_500, 5)).toEqual({ base: 10_000, tax: 500 });
    expect(splitTax(10_000, 0)).toEqual({ base: 10_000, tax: 0 });
  });

  it("rounds the base and keeps base + tax = gross", () => {
    const { base, tax } = splitTax(1_000, 19);
    expect(base).toBe(840); // 840.336…
    expect(base + tax).toBe(1_000);
  });

  it("validates rates", () => {
    expect([0, 5, 19].every(isTaxRate)).toBe(true);
    expect(isTaxRate(16)).toBe(false);
    expect(isTaxRate("19")).toBe(false);
  });
});

describe("taxBreakdown", () => {
  it("groups items by rate in ascending order", () => {
    const lines = taxBreakdown([
      { subtotal: 11_900, taxRate: 19 },
      { subtotal: 5_000, taxRate: 0 },
      { subtotal: 23_800, taxRate: 19 },
      { subtotal: 10_500, taxRate: 5 },
    ]);
    expect(lines).toEqual([
      { rate: 0, gross: 5_000, base: 5_000, tax: 0 },
      { rate: 5, gross: 10_500, base: 10_000, tax: 500 },
      { rate: 19, gross: 35_700, base: 30_000, tax: 5_700 },
    ]);
    expect(taxTotals(lines)).toEqual({ gross: 51_200, base: 45_000, tax: 6_200 });
    expect(hasTax(lines)).toBe(true);
  });

  it("spreads the discount proportionally and sums exactly to the total", () => {
    const items = [
      { subtotal: 10_000, taxRate: 0 },
      { subtotal: 20_000, taxRate: 19 },
    ];
    const lines = taxBreakdown(items, 3_000);
    expect(lines.map((l) => l.gross)).toEqual([9_000, 18_000]);
    expect(lines[1]).toEqual({ rate: 19, gross: 18_000, base: 15_126, tax: 2_874 });

    const odd = taxBreakdown([{ subtotal: 1, taxRate: 0 }, { subtotal: 1, taxRate: 5 }, { subtotal: 1, taxRate: 19 }], 1);
    expect(odd.reduce((s, l) => s + l.gross, 0)).toBe(2);
  });

  it("handles empty sales and discounts larger than the total", () => {
    expect(taxBreakdown([])).toEqual([]);
    const all = taxBreakdown([{ subtotal: 5_000, taxRate: 19 }], 9_000);
    expect(all).toEqual([{ rate: 19, gross: 0, base: 0, tax: 0 }]);
    expect(hasTax(taxBreakdown([{ subtotal: 5_000, taxRate: 0 }]))).toBe(false);
  });
});
