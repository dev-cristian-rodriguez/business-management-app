import { afterAll, describe, expect, it } from "vitest";
import { AppError } from "@/lib/http";
import { bookRecurring, closeCashRegister, createExpense, createRecurring, createSale, recordDebtPayment, updateTransaction } from "@/server/ledger";
import { payment, client, expense, newBusiness, openBalance, prisma, product, sale, supplier, today } from "./helpers";

afterAll(() => prisma.$disconnect());

/** `key` is the `errors` message key carried by the AppError. */
const fails = async (p: Promise<unknown>, status: number, key?: string) => {
  const e = await p.then(() => null, (x) => x);
  expect(e).toBeInstanceOf(AppError);
  expect((e as AppError).status).toBe(status);
  if (key) expect((e as AppError).message).toBe(key);
};

describe("recurring expenses", () => {
  it("books the due occurrence once, advances the date, can skip", async () => {
    const { actor, other } = await newBusiness();
    const r = await createRecurring(actor, { description: "Arriendo", amount: 1_200_000, method: "TRANSFER", categoryId: other.id, supplierId: null, frequency: "MONTHLY", nextDate: "2027-01-31" });
    expect(r.anchorDay).toBe(31);
    // Five simultaneous taps on the occurrence shown on screen: exactly one books it.
    const results = await Promise.allSettled(Array.from({ length: 5 }, () => bookRecurring(actor, r.id, { date: "2027-01-31" })));
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    for (const x of results.filter((x): x is PromiseRejectedResult => x.status === "rejected")) {
      expect(x.reason).toBeInstanceOf(AppError);
      expect((x.reason as AppError).message).toBe("recurring.alreadyBooked");
    }
    const after = await prisma.recurringExpense.findUniqueOrThrow({ where: { id: r.id } });
    expect(after.nextDate).toBe("2027-02-28");
    const tx = await prisma.transaction.findMany({ where: { businessId: actor.businessId } });
    expect(tx).toHaveLength(1);
    expect([tx[0].amount, tx[0].status, tx[0].description]).toEqual([1_200_000, "PAID", "Arriendo"]);
    const skipped = await bookRecurring(actor, r.id, { skip: true });
    expect(skipped.nextDate).toBe("2027-03-31"); // anchor day restored after February
    expect(await prisma.transaction.count({ where: { businessId: actor.businessId } })).toBe(1);
  });

  it("an expense marked 'repeat' creates its recurring template", async () => {
    const { actor, other } = await newBusiness();
    await createExpense(actor, expense({ categoryId: other.id, amount: 90_000, date: "2026-12-15", description: "Internet", repeat: "MONTHLY" }));
    const r = await prisma.recurringExpense.findFirstOrThrow({ where: { businessId: actor.businessId } });
    expect([r.description, r.nextDate, r.frequency]).toEqual(["Internet", "2027-01-15", "MONTHLY"]);
  });
});

describe("cash register closing", () => {
  it("expected = opening + cash in − cash out (other methods excluded)", async () => {
    const { actor, other } = await newBusiness();
    const p = await product(actor, { stockQty: 50 });
    await createSale(actor, sale({ items: [{ productId: p.id, quantity: 5, unitPrice: 10_000 }], payments: [{ method: "CASH", amount: 30_000 }, { method: "NEQUI", amount: 20_000 }] }));
    await createExpense(actor, expense({ categoryId: other.id, amount: 8_000, method: "CASH" }));
    await createExpense(actor, expense({ categoryId: other.id, amount: 5_000, method: "TRANSFER" }));
    const c = await closeCashRegister(actor, { date: today, openingCash: 50_000, countedCash: 71_000, note: null });
    expect([c.cashIn, c.cashOut, c.expectedCash, c.difference]).toEqual([30_000, 8_000, 72_000, -1_000]);
  });
});

describe("editing transactions", () => {
  it("changes amount, method, supplier and category of an expense", async () => {
    const { actor, other, purchase } = await newBusiness();
    const s = await supplier(actor);
    const t = await createExpense(actor, expense({ categoryId: other.id, amount: 10_000 }));
    await updateTransaction(actor, t.id, { amount: 12_500, method: "NEQUI", supplierId: s.id, categoryId: purchase.id });
    const u = await prisma.transaction.findUniqueOrThrow({ where: { id: t.id }, include: { payments: true } });
    expect([u.amount, u.subtotal, u.supplierId, u.categoryId]).toEqual([12_500, 12_500, s.id, purchase.id]);
    expect(u.payments.map((p) => [p.method, p.amount])).toEqual([["NEQUI", 12_500]]);
  });

  it("keeps a credit's debt consistent with what was already paid", async () => {
    const { actor } = await newBusiness();
    const c = await client(actor);
    const t = await createSale(actor, sale({ mode: "free", items: [], amount: 50_000, status: "CREDIT", clientId: c.id }));
    await recordDebtPayment(actor, payment({ partyId: c.id, amount: 20_000 }));
    await fails(updateTransaction(actor, t.id, { amount: 15_000 }), 409, "transaction.alreadyPaidMin");
    await updateTransaction(actor, t.id, { amount: 60_000 });
    expect(await openBalance(c.id)).toBe(40_000);
    await fails(updateTransaction(actor, t.id, { clientId: (await client(actor, "Otro")).id }), 409, "transaction.debtContactLocked");
  });

  it("refuses edits that would desync derived records", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor);
    const withItems = await createSale(actor, sale({ items: [{ productId: p.id, quantity: 1, unitPrice: 10_000 }] }));
    await fails(updateTransaction(actor, withItems.id, { amount: 1 }), 409, "transaction.amountFromProducts");
    const split = await createSale(actor, sale({ mode: "free", items: [], amount: 10_000, payments: [{ method: "CASH", amount: 5_000 }, { method: "CARD", amount: 5_000 }] }));
    await fails(updateTransaction(actor, split.id, { method: "NEQUI" }), 409, "transaction.splitMethod");
    const foreign = await client((await newBusiness("Otro")).actor);
    await fails(updateTransaction(actor, split.id, { clientId: foreign.id }), 404);
  });
});

describe("default text stored in records", () => {
  it("uses the acting user's language (Spanish when none is given)", async () => {
    const { actor } = await newBusiness();
    const c = await client(actor, "Ana");
    await createSale(actor, sale({ mode: "free", items: [], amount: 10_000, status: "CREDIT", clientId: c.id }));
    const free = await createSale(actor, sale({ mode: "free", items: [], amount: 5_000 }));
    expect(free.description).toBe("Venta libre");
    const { transaction } = await recordDebtPayment({ ...actor, locale: "pt" }, payment({ partyId: c.id, amount: 5_000 }));
    expect(transaction.description).toBe("(50%) Pagamento de Ana");
    const en = await createSale({ ...actor, locale: "en" }, sale({ mode: "free", items: [], amount: 1_000 }));
    expect(en.description).toBe("Quick sale");
  });
});
