import { ok, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { search } from "@/server/queries";

/**
 * Quick search for the command palette: `?q=` (2–80 chars) → customers, suppliers, products
 * and transactions of the active business (a few of each, already compact).
 */
export const GET = route(async (req) => {
  const ctx = await requireApi();
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return ok({ clients: [], suppliers: [], products: [], transactions: [] });
  const r = await search(ctx.business.id, q);
  return ok({
    clients: r.clients,
    suppliers: r.suppliers,
    products: r.products.map((p) => ({ id: p.id, name: p.name, salePrice: p.salePrice, stockQty: p.stockQty, trackStock: p.trackStock, unit: p.unit })),
    transactions: r.transactions.map((t) => ({ id: t.id, number: t.number, description: t.description, amount: t.amount, type: t.type, occurredAt: t.occurredAt })),
  });
});
