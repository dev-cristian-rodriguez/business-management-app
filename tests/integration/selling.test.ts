import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { AppError } from "@/lib/http";
import { createExpense, createSale } from "@/server/ledger";
import { getClientCredit, searchProducts } from "@/server/queries";
import { client, expense, newBusiness, openBalance, prisma, product, sale, stockOf } from "./helpers";

afterAll(() => prisma.$disconnect());

describe("idempotent submits (clientRef)", () => {
  it("the same sale retried sequentially records one transaction and moves stock once", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { stockQty: 10 });
    const input = sale({ items: [{ productId: p.id, quantity: 2, unitPrice: 10_000 }], clientRef: randomUUID() });
    const a = await createSale(actor, input);
    const b = await createSale(actor, input);
    expect(b.id).toBe(a.id);
    expect(await prisma.transaction.count({ where: { businessId: actor.businessId } })).toBe(1);
    expect(await stockOf(p.id)).toBe(8);
  });

  it("concurrent submits with the same clientRef create one sale", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { stockQty: 10 });
    const input = sale({ items: [{ productId: p.id, quantity: 1, unitPrice: 10_000 }], clientRef: randomUUID() });
    const results = await Promise.all(Array.from({ length: 5 }, () => createSale(actor, input)));
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await prisma.transaction.count({ where: { businessId: actor.businessId } })).toBe(1);
    expect(await stockOf(p.id)).toBe(9);
  });

  it("expenses: sequential and concurrent retries record one transaction", async () => {
    const { actor, other } = await newBusiness();
    const seq = expense({ categoryId: other.id, amount: 5_000, clientRef: randomUUID() });
    const first = await createExpense(actor, seq);
    expect((await createExpense(actor, seq)).id).toBe(first.id);
    const conc = expense({ categoryId: other.id, amount: 7_000, clientRef: randomUUID() });
    const results = await Promise.all(Array.from({ length: 5 }, () => createExpense(actor, conc)));
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await prisma.transaction.count({ where: { businessId: actor.businessId } })).toBe(2);
  });

  it("a clientRef is scoped to its business", async () => {
    const a = await newBusiness();
    const b = await newBusiness();
    const ref = randomUUID();
    const ta = await createExpense(a.actor, expense({ categoryId: a.other.id, amount: 1_000, clientRef: ref }));
    const tb = await createExpense(b.actor, expense({ categoryId: b.other.id, amount: 1_000, clientRef: ref }));
    expect(tb.id).not.toBe(ta.id);
  });
});

describe("client credit limit", () => {
  it("refuses a credit sale over the limit and allows one within it", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { stockQty: 100 });
    const c = await client(actor);
    await prisma.client.update({ where: { id: c.id }, data: { creditLimit: 50_000 } });

    await createSale(actor, sale({ status: "CREDIT", clientId: c.id, items: [{ productId: p.id, quantity: 3, unitPrice: 10_000 }], dueDate: "2027-01-15" }));
    expect(await openBalance(c.id)).toBe(30_000);
    const debt = await prisma.debt.findFirstOrThrow({ where: { clientId: c.id } });
    expect(debt.dueDate).toBe("2027-01-15");

    const e = await createSale(actor, sale({ status: "CREDIT", clientId: c.id, items: [{ productId: p.id, quantity: 3, unitPrice: 10_000 }] })).then(() => null, (x: unknown) => x);
    expect(e).toBeInstanceOf(AppError);
    expect([(e as AppError).status, (e as AppError).code, (e as AppError).message]).toEqual([409, "CREDIT_LIMIT", "sale.creditLimitExceeded"]);
    expect((e as AppError).params).toMatchObject({ amountLimit: 50_000, amountOutstanding: 30_000, amountAvailable: 20_000 });

    // Exactly up to the limit is fine; paid sales are never limited.
    await createSale(actor, sale({ status: "CREDIT", clientId: c.id, items: [{ productId: p.id, quantity: 2, unitPrice: 10_000 }] }));
    await createSale(actor, sale({ clientId: c.id, items: [{ productId: p.id, quantity: 5, unitPrice: 10_000 }] }));
    expect(await getClientCredit(actor.businessId, c.id)).toEqual({ creditLimit: 50_000, outstanding: 50_000, available: 0 });
  });

  it("a client without a limit can owe any amount", async () => {
    const { actor } = await newBusiness();
    const c = await client(actor);
    await createSale(actor, sale({ mode: "free", items: [], amount: 9_000_000, status: "CREDIT", clientId: c.id }));
    expect(await getClientCredit(actor.businessId, c.id)).toEqual({ creditLimit: null, outstanding: 9_000_000, available: null });
  });
});

describe("product search", () => {
  it("searches by name and exact code, scoped to the business, favorites first, paged", async () => {
    const a = await newBusiness();
    const b = await newBusiness();
    const tag = randomUUID().slice(0, 6);
    await product(a.actor, { name: `Arroz ${tag} blanco` });
    const fav = await product(a.actor, { name: `Zanahoria ${tag}` });
    await prisma.product.update({ where: { id: fav.id }, data: { favorite: true } });
    const coded = await product(a.actor, { name: `Leche ${tag}` });
    await prisma.product.update({ where: { id: coded.id }, data: { sku: `770${tag}` } });
    await product(b.actor, { name: `Arroz ${tag} ajeno` });

    const byName = await searchProducts(a.actor.businessId, { q: `arroz ${tag}` });
    expect(byName.items.map((p) => p.name)).toEqual([`Arroz ${tag} blanco`]);

    const all = await searchProducts(a.actor.businessId, {});
    expect(all.items[0].id).toBe(fav.id); // favorites first
    expect(all.items).toHaveLength(3);

    const bySku = await searchProducts(a.actor.businessId, { sku: `770${tag}` });
    expect(bySku.items.map((p) => p.id)).toEqual([coded.id]);
    expect((await searchProducts(b.actor.businessId, { sku: `770${tag}` })).items).toHaveLength(0);
    // Typing the code in the search box surfaces it too.
    expect((await searchProducts(a.actor.businessId, { q: `770${tag}` })).items[0]?.id).toBe(coded.id);

    expect((await searchProducts(a.actor.businessId, { favorites: true })).items.map((p) => p.id)).toEqual([fav.id]);

    const page1 = await searchProducts(a.actor.businessId, { limit: 2 });
    expect(page1.items).toHaveLength(2);
    expect(page1.nextCursor).not.toBeNull();
    const page2 = await searchProducts(a.actor.businessId, { limit: 2, cursor: page1.nextCursor });
    expect(page2.items).toHaveLength(1);
    expect(page2.nextCursor).toBeNull();
  });
});
