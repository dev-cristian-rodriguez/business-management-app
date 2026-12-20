import "server-only";
import { resolveOccurredAt } from "@/lib/dates";
import { AppError } from "@/lib/http";
import type { QuoteInput } from "@/lib/validators";
import { Actor, assertClient, audit, lineTotal, nextNumber, runTx, TX } from "./core";

export async function createQuote(actor: Actor, input: QuoteInput) {
  return runTx(async (tx) => {
    const { businessId } = actor;
    const client = await assertClient(tx, businessId, input.clientId);
    const products = await tx.product.findMany({ where: { businessId, id: { in: input.items.map((i) => i.productId) } } });
    const byId = new Map(products.map((p) => [p.id, p]));
    const items = input.items.map((l) => {
      const p = byId.get(l.productId);
      if (!p) throw new AppError("notFound.productGone", 404);
      return { productId: p.id, name: p.name, unit: p.unit, quantity: l.quantity, unitPrice: l.unitPrice, subtotal: lineTotal(l.quantity, l.unitPrice) };
    });
    const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
    if (input.discount > subtotal) throw new AppError("sale.discountExceedsSubtotal");
    const number = await nextNumber(tx, businessId, "quoteCounter");
    const quote = await tx.quote.create({
      data: {
        businessId,
        number,
        clientId: client?.id ?? null,
        subtotal,
        discount: input.discount,
        total: subtotal - input.discount,
        notes: input.notes,
        validUntil: input.validUntil ? resolveOccurredAt(input.validUntil, "23:59") : null,
        createdById: actor.userId,
        items: { createMany: { data: items } },
      },
    });
    await audit(tx, actor, "quote.create", quote.id, { number: quote.number, amount: quote.total });
    return quote;
  }, TX);
}
