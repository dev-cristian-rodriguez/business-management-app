import { describe, expect, it } from "vitest";
import { allocatePurchase, weightedCost } from "@/server/ledger";

describe("purchase allocation", () => {
  it("splits proportionally to current cost value and sums exactly", () => {
    const out = allocatePurchase(100_000, [
      { quantity: 2, costPrice: 10_000 },
      { quantity: 1, costPrice: 30_000 },
    ]);
    expect(out).toEqual([40_000, 60_000]);
  });
  it("falls back to quantity weights when costs are unknown", () => {
    expect(allocatePurchase(10_000, [{ quantity: 1, costPrice: 0 }, { quantity: 3, costPrice: 0 }])).toEqual([2_500, 7_500]);
  });
  it("never loses or invents pesos to rounding", () => {
    const out = allocatePurchase(100, [{ quantity: 1, costPrice: 1 }, { quantity: 1, costPrice: 1 }, { quantity: 1, costPrice: 1 }]);
    expect(out.reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe("weighted average cost", () => {
  it("blends existing stock with the new purchase", () => {
    expect(weightedCost(10, 10_000, 10, 12_000)).toBe(11_000);
  });
  it("uses the purchase cost when there is no stock (or negative)", () => {
    expect(weightedCost(0, 10_000, 5, 12_000)).toBe(12_000);
    expect(weightedCost(-3, 10_000, 5, 12_000)).toBe(12_000);
  });
  it("handles decimal quantities", () => {
    expect(weightedCost(2.5, 20_000, 7.5, 16_000)).toBe(17_000);
  });
});
