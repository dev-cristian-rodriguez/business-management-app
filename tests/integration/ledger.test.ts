import { afterAll, describe, expect, it } from "vitest";
import { AppError } from "@/lib/http";
import { adjustStock, createExpense, createQuote, createSale, deleteTransaction, recordDebtPayment } from "@/server/ledger";
import { payment, client, expense, newBusiness, openBalance, prisma, product, sale, stockOf, supplier } from "./helpers";

afterAll(() => prisma.$disconnect());

/** `key` is the `errors` message key carried by the AppError. */
const rejectsWith = async (p: Promise<unknown>, status: number, key?: string) => {
  const e = await p.then(() => null, (err) => err);
  expect(e, "expected the call to fail").toBeInstanceOf(AppError);
  expect((e as AppError).status).toBe(status);
  if (key) expect((e as AppError).message).toBe(key);
};

describe("sales", () => {
  it("deducts stock, applies discount, records split payments", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { salePrice: 14_000, stockQty: 10 });
    const t = await createSale(actor, sale({ items: [{ productId: p.id, quantity: 3, unitPrice: 14_000 }], discount: 2_000, payments: [{ method: "CASH", amount: 20_000 }, { method: "NEQUI", amount: 20_000 }] }));
    expect(t.amount).toBe(40_000);
    expect(t.subtotal).toBe(42_000);
    expect(await stockOf(p.id)).toBe(7);
    const pays = await prisma.transactionPayment.findMany({ where: { transactionId: t.id } });
    expect(pays.map((x) => [x.method, x.amount]).sort()).toEqual([["CASH", 20_000], ["NEQUI", 20_000]]);
    const mv = await prisma.stockMovement.findFirst({ where: { transactionId: t.id } });
    expect(mv?.quantity.toNumber()).toBe(-3);
    expect(mv?.stockAfter.toNumber()).toBe(7);
  });

  it("sells decimal kilos with exact integer money", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { unit: "KG", salePrice: 24_000, stockQty: 5.5 });
    const t = await createSale(actor, sale({ items: [{ productId: p.id, quantity: 2.375, unitPrice: 24_000 }] }));
    expect(t.amount).toBe(57_000);
    expect(await stockOf(p.id)).toBe(3.125);
  });

  it("rejects payments that don't add up, and rolls everything back on insufficient stock", async () => {
    const { actor, business } = await newBusiness();
    const p = await product(actor, { stockQty: 2 });
    await rejectsWith(createSale(actor, sale({ items: [{ productId: p.id, quantity: 1, unitPrice: 10_000 }], payments: [{ method: "CASH", amount: 1_000 }, { method: "CARD", amount: 1_000 }] })), 400, "sale.paymentsMismatch");
    await rejectsWith(createSale(actor, sale({ items: [{ productId: p.id, quantity: 3, unitPrice: 10_000 }] })), 409, "stock.insufficientLeft");
    expect(await stockOf(p.id)).toBe(2);
    expect(await prisma.transaction.count({ where: { businessId: business.id } })).toBe(0);
    expect((await prisma.business.findUniqueOrThrow({ where: { id: business.id } })).txCounter).toBe(0);
  });

  it("never oversells under concurrency", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { stockQty: 3 });
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => createSale(actor, sale({ items: [{ productId: p.id, quantity: 1, unitPrice: 10_000 }] }))));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    expect(await stockOf(p.id)).toBe(0);
  });

  it("numbers transactions sequentially per business", async () => {
    const a = await newBusiness("A");
    const b = await newBusiness("B");
    const pa = await product(a.actor);
    const pb = await product(b.actor);
    const n1 = await createSale(a.actor, sale({ items: [{ productId: pa.id, quantity: 1, unitPrice: 1_000 }] }));
    const n2 = await createSale(a.actor, sale({ items: [{ productId: pa.id, quantity: 1, unitPrice: 1_000 }] }));
    const m1 = await createSale(b.actor, sale({ items: [{ productId: pb.id, quantity: 1, unitPrice: 1_000 }] }));
    expect([n1.number, n2.number, m1.number]).toEqual([1, 2, 1]);
  });

  it("deleting a sale returns the stock", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { stockQty: 5 });
    const t = await createSale(actor, sale({ items: [{ productId: p.id, quantity: 4, unitPrice: 10_000 }] }));
    await deleteTransaction(actor, t.id);
    expect(await stockOf(p.id)).toBe(5);
    expect(await prisma.transaction.findUnique({ where: { id: t.id } })).toBeNull();
  });
});

describe("debts and payments", () => {
  async function twoCreditSales() {
    const ctx = await newBusiness();
    const c = await client(ctx.actor);
    const p = await product(ctx.actor, { stockQty: 100 });
    const d1 = await createSale(ctx.actor, sale({ status: "CREDIT", clientId: c.id, date: "2026-01-05", items: [{ productId: p.id, quantity: 3, unitPrice: 10_000 }] }));
    const d2 = await createSale(ctx.actor, sale({ status: "CREDIT", clientId: c.id, date: "2026-01-10", items: [{ productId: p.id, quantity: 5, unitPrice: 10_000 }] }));
    return { ...ctx, c, d1, d2 };
  }

  it("applies an payment FIFO and restores it on delete", async () => {
    const { actor, c, d1, d2 } = await twoCreditSales();
    expect(await openBalance(c.id)).toBe(80_000);
    const { transaction, remaining } = await recordDebtPayment(actor, payment({ partyId: c.id, amount: 40_000 }));
    expect(remaining).toBe(40_000);
    const debt1 = await prisma.debt.findUniqueOrThrow({ where: { transactionId: d1.id } });
    const debt2 = await prisma.debt.findUniqueOrThrow({ where: { transactionId: d2.id } });
    expect([debt1.status, debt1.balance]).toEqual(["PAID", 0]); // oldest first
    expect(debt2.balance).toBe(40_000);
    expect(transaction.status).toBe("PAID"); // shows in Balance
    await deleteTransaction(actor, transaction.id);
    expect(await openBalance(c.id)).toBe(80_000);
  });

  it("can target one specific debt, settle, and refuses over-payment", async () => {
    const { actor, c, d2 } = await twoCreditSales();
    const debt2 = await prisma.debt.findUniqueOrThrow({ where: { transactionId: d2.id } });
    await recordDebtPayment(actor, payment({ partyId: c.id, debtId: debt2.id, amount: 10_000 }));
    expect((await prisma.debt.findUniqueOrThrow({ where: { id: debt2.id } })).balance).toBe(40_000);
    await rejectsWith(recordDebtPayment(actor, payment({ partyId: c.id, amount: 999_999 })), 409, "debt.paymentExceeds");
    await recordDebtPayment(actor, payment({ partyId: c.id, amount: 1, settle: true }));
    expect(await openBalance(c.id)).toBe(0);
  });

  it("won't delete a credit sale that already has payments", async () => {
    const { actor, c, d1 } = await twoCreditSales();
    await recordDebtPayment(actor, payment({ partyId: c.id, amount: 5_000 }));
    await rejectsWith(deleteTransaction(actor, d1.id), 409, "debt.hasPayments");
  });

  it("concurrent payments never over-pay (serializable + automatic retry)", async () => {
    const { actor, c } = await twoCreditSales(); // 80.000 outstanding
    const results = await Promise.allSettled([1, 2, 3].map(() => recordDebtPayment(actor, payment({ partyId: c.id, amount: 30_000 }))));
    const ok = results.filter((r) => r.status === "fulfilled").length;
    expect(ok).toBe(2); // 60.000 fits, a third 30.000 doesn't
    for (const r of results) if (r.status === "rejected") expect(r.reason).toBeInstanceOf(AppError);
    expect(await openBalance(c.id)).toBe(20_000);
  });
});

describe("expenses and inventory", () => {
  it("restocks, allocates the purchase total and updates weighted-average cost", async () => {
    const { actor, purchase } = await newBusiness();
    const s = await supplier(actor);
    const eggs = await product(actor, { costPrice: 10_000, stockQty: 10 });
    const feed = await product(actor, { costPrice: 70_000, stockQty: 0 });
    const t = await createExpense(actor, expense({ categoryId: purchase.id, amount: 300_000, supplierId: s.id, restock: [{ productId: eggs.id, quantity: 10 }, { productId: feed.id, quantity: 2 }] }));
    // weights 100.000 : 140.000 → 125.000 / 175.000
    const items = await prisma.transactionItem.findMany({ where: { transactionId: t.id }, orderBy: { subtotal: "asc" } });
    expect(items.map((i) => i.subtotal)).toEqual([125_000, 175_000]);
    expect(await stockOf(eggs.id)).toBe(20);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: eggs.id } })).costPrice).toBe(11_250); // (10×10.000 + 10×12.500) / 20
    expect((await prisma.product.findUniqueOrThrow({ where: { id: feed.id } })).costPrice).toBe(87_500); // no prior stock
    await deleteTransaction(actor, t.id);
    expect(await stockOf(eggs.id)).toBe(10);
  });

  it("credit expense creates a payable debt for the supplier", async () => {
    const { actor, other } = await newBusiness();
    const s = await supplier(actor);
    await createExpense(actor, expense({ categoryId: other.id, amount: 50_000, status: "CREDIT", supplierId: s.id }));
    const d = await prisma.debt.findFirstOrThrow({ where: { supplierId: s.id } });
    expect([d.kind, d.balance]).toEqual(["PAYABLE", 50_000]);
  });

  it("stock adjustment detects stale reads", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { stockQty: 5 });
    await rejectsWith(adjustStock(actor, p.id, { quantity: 8, expected: 4, note: null }), 409, "stock.changed");
    expect((await adjustStock(actor, p.id, { quantity: 8, expected: 5, note: "conteo" })).stockQty).toBe(8);
  });
});

describe("tenancy", () => {
  it("cannot use another business's products, clients or transactions", async () => {
    const a = await newBusiness("A");
    const b = await newBusiness("B");
    const foreignProduct = await product(b.actor);
    const foreignClient = await client(b.actor);
    await rejectsWith(createSale(a.actor, sale({ items: [{ productId: foreignProduct.id, quantity: 1, unitPrice: 1 }] })), 404);
    await rejectsWith(createSale(a.actor, sale({ status: "CREDIT", clientId: foreignClient.id, items: [{ productId: (await product(a.actor)).id, quantity: 1, unitPrice: 1 }] })), 404);
    await rejectsWith(recordDebtPayment(a.actor, payment({ partyId: foreignClient.id, amount: 1 })), 404);
    const bt = await createSale(b.actor, sale({ items: [{ productId: foreignProduct.id, quantity: 1, unitPrice: 1_000 }] }));
    await rejectsWith(deleteTransaction(a.actor, bt.id), 404);
  });
});

describe("quotes", () => {
  it("converts into a sale exactly once", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { stockQty: 10 });
    const q = await createQuote(actor, { clientId: null, items: [{ productId: p.id, quantity: 2, unitPrice: 9_000 }], discount: 0, notes: null, validUntil: null });
    expect(q.total).toBe(18_000);
    const input = sale({ quoteId: q.id, items: [{ productId: p.id, quantity: 2, unitPrice: 9_000 }] });
    await createSale(actor, input);
    await rejectsWith(createSale(actor, input), 409, "quote.alreadyConverted");
    expect(await stockOf(p.id)).toBe(8); // second attempt rolled back
  });
});
