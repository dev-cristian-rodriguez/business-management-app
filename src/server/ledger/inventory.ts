import "server-only";
import { Prisma } from "@prisma/client";
import { formatQty } from "@/lib/format";
import { AppError } from "@/lib/http";
import { Actor, audit, localeOf, moveStock, num, runTx, SERIALIZABLE, TX } from "./core";

export async function createProduct(actor: Actor, data: Prisma.ProductUncheckedCreateInput & { stockQty?: number }) {
  return runTx(async (tx) => {
    if (data.imageId) {
      const img = await tx.storedFile.findFirst({ where: { id: data.imageId, businessId: actor.businessId, kind: "PRODUCT_IMAGE" } });
      if (!img) throw new AppError("files.invalidImage");
    }
    const product = await tx.product.create({ data: { ...data, businessId: actor.businessId } });
    const qty = Number(data.stockQty ?? 0);
    if (product.trackStock && qty > 0) {
      await tx.stockMovement.create({ data: { businessId: actor.businessId, productId: product.id, type: "INITIAL", quantity: qty, stockAfter: qty, userId: actor.userId } });
    }
    await audit(tx, actor, "product.create", product.id, { name: product.name });
    return product;
  }, TX);
}

/** "Actualizar unidades": set absolute stock, with optimistic check against what the user saw. */
export async function adjustStock(actor: Actor, productId: string, input: { quantity: number; expected: number; note: string | null }) {
  return runTx(async (tx) => {
    const p = await tx.product.findFirst({ where: { id: productId, businessId: actor.businessId } });
    if (!p) throw new AppError("notFound.product", 404);
    if (!p.trackStock) throw new AppError("stock.notTracked");
    const current = num(p.stockQty);
    if (Math.round(current * 1000) !== Math.round(input.expected * 1000)) {
      throw new AppError("stock.changed", 409, undefined, { qty: formatQty(current, localeOf(actor)) });
    }
    const delta = Math.round((input.quantity - current) * 1000) / 1000;
    if (delta === 0) return { stockQty: current };
    const after = await moveStock(tx, actor, p, delta, "ADJUSTMENT", null, input.note);
    await audit(tx, actor, "stock.adjust", p.id, { name: p.name, from: current, to: after, note: input.note });
    return { stockQty: after };
  }, SERIALIZABLE);
}
