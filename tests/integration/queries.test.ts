import { afterAll, describe, expect, it, vi } from "vitest";

// getBalanceReport labels uncategorized expenses through next-intl; a key echo is enough here.
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));

const { createQuote, createSale } = await import("@/server/ledger");
const { getBalanceReport, getPartyDebts, getQuotes, searchProducts } = await import("@/server/queries");
const { runMaintenance } = await import("@/server/maintenance");
const { client, newBusiness, prisma, product, sale, today } = await import("./helpers");

afterAll(() => prisma.$disconnect());

describe("debt detail paging", () => {
  it("bounds both lists but computes balance and open count over every debt", async () => {
    const { actor } = await newBusiness();
    const c = await client(actor);
    for (const amount of [10_000, 20_000, 30_000]) {
      await createSale(actor, sale({ mode: "free", amount, status: "CREDIT", clientId: c.id, items: [] }));
    }
    const page = await getPartyDebts(actor.businessId, "RECEIVABLE", c.id, 2);
    expect(page?.debts).toHaveLength(2);
    expect(page?.hasMoreDebts).toBe(true);
    expect(page?.balance).toBe(60_000);
    expect(page?.openCount).toBe(3);

    const all = await getPartyDebts(actor.businessId, "RECEIVABLE", c.id, 50);
    expect(all?.debts).toHaveLength(3);
    expect(all?.hasMoreDebts).toBe(false);
  });
});

describe("balance summary", () => {
  it("aggregates top products and gross profit in SQL, net of discounts", async () => {
    const { actor } = await newBusiness();
    const a = await product(actor, { name: "Pechuga", costPrice: 6_000, stockQty: 50 });
    const b = await product(actor, { name: "Alas", costPrice: 2_000, stockQty: 50 });
    // 20.000 + 10.000 = 30.000 − 3.000 discount → revenue 27.000; cost 12.000 + 4.000.
    await createSale(actor, sale({ discount: 3_000, items: [{ productId: a.id, quantity: 2, unitPrice: 10_000 }, { productId: b.id, quantity: 2, unitPrice: 5_000 }] }));
    const r = await getBalanceReport(actor.businessId, today, today);
    expect(r.topProducts.map((p) => p.name)).toEqual(["Pechuga", "Alas"]);
    expect(r.topProducts[0]).toMatchObject({ qty: 2, revenue: 18_000, cost: 12_000 });
    expect(r.grossProfit).toBe(27_000 - 16_000);
    expect(r.salesCount).toBe(1);
    expect(r.salesTotal).toBe(27_000);
  });
});

describe("quotes list paging", () => {
  it("returns the newest quotes first and says when there are more", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor);
    for (let i = 0; i < 3; i++) await createQuote(actor, { clientId: null, items: [{ productId: p.id, quantity: 1, unitPrice: 1_000 }], discount: 0, notes: null, validUntil: null });
    const page = await getQuotes(actor.businessId, 2);
    expect(page.quotes.map((q) => q.number)).toEqual([3, 2]);
    expect(page.hasMore).toBe(true);
    expect((await getQuotes(actor.businessId, 10)).hasMore).toBe(false);
  });
});

describe("product search keyset paging", () => {
  it("walks every product exactly once, favorites first, even with equal names", async () => {
    const { actor } = await newBusiness();
    const names = ["Arroz", "Arroz", "Banano", "Café", "Huevos", "Leche", "Pan"];
    const ids: string[] = [];
    for (const name of names) ids.push((await product(actor, { name })).id);
    await prisma.product.update({ where: { id: ids[5] }, data: { favorite: true } });

    const seen: string[] = [];
    let cursor: string | null = null;
    for (let guard = 0; guard < 10; guard++) {
      const page: Awaited<ReturnType<typeof searchProducts>> = await searchProducts(actor.businessId, { limit: 2, cursor });
      seen.push(...page.items.map((p) => p.id));
      cursor = page.nextCursor;
      if (!cursor) break;
    }
    expect(seen).toHaveLength(names.length);
    expect(new Set(seen).size).toBe(names.length);
    expect(seen[0]).toBe(ids[5]); // the favorite
  });

  it("an invalid cursor restarts from the first page", async () => {
    const { actor } = await newBusiness();
    await product(actor, { name: "Único" });
    const page = await searchProducts(actor.businessId, { cursor: "not-a-cursor" });
    expect(page.items.map((p) => p.name)).toEqual(["Único"]);
  });
});

describe("maintenance", () => {
  it("removes expired sessions, used tokens and audit entries past retention, and keeps the rest", async () => {
    const { actor } = await newBusiness();
    const now = new Date();
    const past = new Date(now.getTime() - 60_000);
    const future = new Date(now.getTime() + 86_400_000);
    const old = new Date(now.getTime() - 800 * 86_400_000);
    const tag = `${Date.now()}`;
    await prisma.session.createMany({ data: [{ id: `old-${tag}`, userId: actor.userId, expiresAt: past }, { id: `live-${tag}`, userId: actor.userId, expiresAt: future }] });
    await prisma.authToken.createMany({
      data: [
        { userId: actor.userId, kind: "PASSWORD_RESET", tokenHash: `used-${tag}`, expiresAt: future, usedAt: past },
        { userId: actor.userId, kind: "PASSWORD_RESET", tokenHash: `live-${tag}`, expiresAt: future },
      ],
    });
    const entry = { businessId: actor.businessId, userId: actor.userId, action: "product.update", entityId: "x" };
    await prisma.auditLog.createMany({ data: [{ ...entry, createdAt: old }, { ...entry, createdAt: now }] });

    await runMaintenance(now);

    expect(await prisma.session.findMany({ where: { id: { in: [`old-${tag}`, `live-${tag}`] } }, select: { id: true } })).toEqual([{ id: `live-${tag}` }]);
    expect((await prisma.authToken.findMany({ where: { tokenHash: { in: [`used-${tag}`, `live-${tag}`] } } })).map((t) => t.tokenHash)).toEqual([`live-${tag}`]);
    expect(await prisma.auditLog.count({ where: { businessId: actor.businessId, entityId: "x" } })).toBe(1);
  });
});
