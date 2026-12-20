import { afterAll, describe, expect, it } from "vitest";
import { createExpense, createSale } from "@/server/ledger";
import { getPeriodTotals, getProductProfit, getSalesByHour, getSalesByWeekday, getTopCustomers, pctChange, previousRange } from "@/server/queries/reports";
import { client, expense, newBusiness, prisma, product, sale } from "./helpers";

afterAll(() => prisma.$disconnect());

const MON = "2026-12-14";
const TUE = "2026-12-15";

/** Seeds a small week of sales (Bogotá times) and returns the ids involved. */
async function seed() {
  const b = await newBusiness();
  const { actor } = b;
  const p1 = await product(actor, { name: "Arroz", salePrice: 10_000, costPrice: 6_000, stockQty: 50 });
  const p2 = await product(actor, { name: "Huevos", salePrice: 5_000, costPrice: 2_000, stockQty: 50 });
  const p3 = await product(actor, { name: "Borrado", salePrice: 3_000, costPrice: 1_000, stockQty: 50 });
  const ana = await client(actor, "Ana");
  const beto = await client(actor, "Beto");

  await createSale(actor, sale({ date: MON, time: "09:30", items: [{ productId: p1.id, quantity: 3, unitPrice: 10_000 }] }));
  // 20.000 − 2.000 discount: each line gets 10% off (9.000 + 9.000).
  await createSale(actor, sale({ date: MON, time: "09:45", clientId: beto.id, discount: 2_000, items: [{ productId: p1.id, quantity: 1, unitPrice: 10_000 }, { productId: p2.id, quantity: 2, unitPrice: 5_000 }] }));
  await createSale(actor, sale({ date: MON, time: "10:00", items: [{ productId: p3.id, quantity: 1, unitPrice: 3_000 }] }));
  // 21:30 in Bogotá is already Tuesday in UTC: must still count as Monday, 21h.
  await createSale(actor, sale({ mode: "free", items: [], amount: 7_000, date: MON, time: "21:30", clientId: ana.id }));
  await createSale(actor, sale({ date: TUE, time: "18:00", status: "CREDIT", clientId: ana.id, items: [{ productId: p2.id, quantity: 1, unitPrice: 5_000 }] }));
  await createExpense(actor, expense({ categoryId: b.other.id, amount: 10_000, date: MON }));
  // Outside the range.
  await createSale(actor, sale({ date: "2026-12-16", time: "12:00", items: [{ productId: p1.id, quantity: 5, unitPrice: 10_000 }] }));
  // Deleted product: its lines stay, grouped by the snapshot name.
  await prisma.product.delete({ where: { id: p3.id } });
  return { ...b, p1, p2, ana, beto };
}

describe("reports", () => {
  it("profit per product: revenue net of discounts, cost from snapshots, margin", async () => {
    const { business, p1, p2 } = await seed();
    const rows = await getProductProfit(business.id, MON, TUE, "profit");
    expect(rows.map((r) => [r.name, r.units, r.revenue, r.cost, r.profit, r.margin, r.sales])).toEqual([
      ["Arroz", 4, 39_000, 24_000, 15_000, 38.5, 2],
      ["Huevos", 3, 14_000, 6_000, 8_000, 57.1, 2],
      ["Borrado", 1, 3_000, 1_000, 2_000, 66.7, 1],
    ]);
    expect(rows[0].productId).toBe(p1.id);
    expect(rows[1].productId).toBe(p2.id);
    expect(rows[2].productId).toBeNull();

    const byUnits = await getProductProfit(business.id, MON, TUE, "units");
    expect(byUnits.map((r) => r.name)).toEqual(["Arroz", "Huevos", "Borrado"]);

    // Other businesses see nothing.
    const other = await newBusiness("Otro");
    expect(await getProductProfit(other.business.id, MON, TUE)).toEqual([]);
  });

  it("buckets sales by weekday and hour in Bogotá time", async () => {
    const { business } = await seed();
    const days = await getSalesByWeekday(business.id, MON, TUE);
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ slot: 1, count: 4, total: 58_000 });
    expect(days[1]).toEqual({ slot: 2, count: 1, total: 5_000 });
    const hours = await getSalesByHour(business.id, MON, TUE);
    expect(hours).toHaveLength(24);
    expect(hours.filter((h) => h.count).map((h) => [h.slot, h.count, h.total])).toEqual([
      [9, 2, 48_000],
      [10, 1, 3_000],
      [18, 1, 5_000],
      [21, 1, 7_000],
    ]);
  });

  it("period totals, previous period and top customers", async () => {
    const { business, ana, beto } = await seed();
    expect(await getPeriodTotals(business.id, MON, TUE)).toEqual({ income: 58_000, expenses: 10_000, profit: 48_000, sales: 5, avgTicket: 12_600 });

    const top = await getTopCustomers(business.id, MON, TUE);
    expect(top.map((c) => [c.id, c.revenue, c.sales, c.openDebt])).toEqual([
      [beto.id, 18_000, 1, 0],
      [ana.id, 12_000, 2, 5_000],
    ]);

    expect(previousRange("month", "2026-12-01", "2026-12-31")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(previousRange("week", MON, "2026-12-20")).toEqual({ from: "2026-12-07", to: "2026-12-13" });
    expect(previousRange("range", "2026-12-10", MON)).toEqual({ from: "2026-12-05", to: "2026-12-09" });
    expect([pctChange(150, 100), pctChange(50, 100), pctChange(5, 0), pctChange(0, 0)]).toEqual([50, -50, null, 0]);
  });
});
