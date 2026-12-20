import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppContext } from "@/server/auth";
import { createSale, deleteTransaction } from "@/server/ledger";
import { getAuditFeed } from "@/server/queries/audit";
import { client, newBusiness, prisma, product, sale } from "./helpers";

/** Route handlers read the session from cookies; tests swap in the acting user directly. */
const session: { ctx: AppContext | null } = { ctx: null };
vi.mock("@/server/auth", () => ({
  requireApi: async () => {
    if (!session.ctx) throw new Error("no session");
    return session.ctx;
  },
}));

const { PATCH: patchProduct, DELETE: deleteProduct } = await import("@/app/api/products/[id]/route");
const { PATCH: patchBusiness } = await import("@/app/api/businesses/current/route");

afterAll(() => prisma.$disconnect());
beforeEach(() => {
  session.ctx = null;
});

async function signIn(b: Awaited<ReturnType<typeof newBusiness>>) {
  const business = await prisma.business.findUniqueOrThrow({ where: { id: b.business.id }, select: { id: true, name: true, category: true, phone: true, address: true, taxId: true } });
  session.ctx = { user: { id: b.user.id, name: b.user.name, email: b.user.email }, business, role: "OWNER", businesses: [] };
}
const json = (method: string, body: unknown) => new Request("http://test.local/api", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe("audit log", () => {
  it("deleting a transaction keeps a full snapshot of it", async () => {
    const { actor } = await newBusiness();
    const p = await product(actor, { name: "Arroz", salePrice: 4_500 });
    const c = await client(actor, "Ana");
    const tx = await createSale(actor, sale({ items: [{ productId: p.id, quantity: 4, unitPrice: 4_500 }], clientId: c.id, notes: "Pedido por WhatsApp", payments: [{ method: "NEQUI", amount: 18_000 }] }));
    await deleteTransaction(actor, tx.id);

    const entry = await prisma.auditLog.findFirstOrThrow({ where: { businessId: actor.businessId, action: "transaction.delete", entityId: tx.id } });
    expect(entry.userId).toBe(actor.userId);
    expect(entry.data).toMatchObject({
      number: tx.number,
      amount: 18_000,
      type: "INCOME",
      party: "Ana",
      notes: "Pedido por WhatsApp",
      items: [{ name: "Arroz", quantity: 4, unitPrice: 4_500, subtotal: 18_000 }],
      payments: [{ method: "NEQUI", amount: 18_000 }],
    });
    // The feed returns it, and the "deletions" group filters to it.
    const feed = await getAuditFeed(actor.businessId, { group: "deletions", limit: 10 });
    expect(feed.items.map((i) => i.action)).toEqual(["transaction.delete"]);
    expect(feed.items[0].user?.id).toBe(actor.userId);
  });

  it("product updates record only the fields that changed; deletes keep the record", async () => {
    const b = await newBusiness();
    const p = await product(b.actor, { name: "Leche", salePrice: 4_000, costPrice: 3_000 });
    await prisma.product.update({ where: { id: p.id }, data: { favorite: true, taxRate: 19 } });
    await signIn(b);

    const res = await patchProduct(json("PATCH", { salePrice: 4_500, name: "Leche" }), params(p.id));
    expect(res.status).toBe(200);
    const upd = await prisma.auditLog.findFirstOrThrow({ where: { businessId: b.business.id, action: "product.update", entityId: p.id } });
    expect(upd.data).toMatchObject({ name: "Leche", changes: { salePrice: { from: 4_000, to: 4_500 } } });
    expect(Object.keys((upd.data as { changes: object }).changes)).toEqual(["salePrice"]);
    // Fields not sent keep their values (Zod defaults must not reset them).
    expect(await prisma.product.findUniqueOrThrow({ where: { id: p.id }, select: { favorite: true, taxRate: true } })).toEqual({ favorite: true, taxRate: 19 });

    // A no-op update leaves no entry.
    await patchProduct(json("PATCH", { salePrice: 4_500 }), params(p.id));
    expect(await prisma.auditLog.count({ where: { businessId: b.business.id, action: "product.update" } })).toBe(1);

    expect((await deleteProduct(new Request("http://test.local/api", { method: "DELETE" }), params(p.id))).status).toBe(204);
    const del = await prisma.auditLog.findFirstOrThrow({ where: { businessId: b.business.id, action: "product.delete", entityId: p.id } });
    expect(del.data).toMatchObject({ id: p.id, name: "Leche", salePrice: 4_500, costPrice: 3_000, stockQty: 10 });
  });

  it("business updates record from → to", async () => {
    const b = await newBusiness("Tienda Ana");
    await signIn(b);
    expect((await patchBusiness(json("PATCH", { phone: "3001234567" }), undefined)).status).toBe(200);
    const e = await prisma.auditLog.findFirstOrThrow({ where: { businessId: b.business.id, action: "business.update" } });
    expect(e.data).toMatchObject({ name: "Tienda Ana", changes: { phone: { from: null, to: "3001234567" } } });
  });
});
