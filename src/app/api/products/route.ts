import { getUiLocale } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { ok, readJson, route } from "@/lib/http";
import { productSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { createProduct } from "@/server/ledger";
import { searchProducts } from "@/server/queries";

/**
 * Paged product search for the selling flows:
 * `?q=&limit=&cursor=&favorites=1&lowStock=1&tracked=1` or `?sku=CODE` (exact barcode lookup).
 * Returns `{ items, nextCursor }`, scoped to the current business.
 */
export const GET = route(async (req) => {
  const ctx = await requireApi();
  const sp = new URL(req.url).searchParams;
  const flag = (k: string) => sp.get(k) === "1";
  return ok(
    await searchProducts(ctx.business.id, {
      q: (sp.get("q") ?? "").slice(0, 80),
      sku: (sp.get("sku") ?? "").trim().slice(0, 80) || undefined,
      limit: Number(sp.get("limit")) || undefined,
      cursor: sp.get("cursor"),
      favorites: flag("favorites"),
      lowStock: flag("lowStock"),
      tracked: flag("tracked"),
    }),
  );
});

export const POST = route(async (req) => {
  const ctx = await requireApi(can.manageCatalog);
  const data = productSchema.parse(await readJson(req));
  if (data.unit === "SERVICE") data.trackStock = false;
  const product = await createProduct({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, { ...data, businessId: ctx.business.id, stockQty: data.trackStock ? data.stockQty : 0 });
  return ok({ id: product.id }, 201);
});
