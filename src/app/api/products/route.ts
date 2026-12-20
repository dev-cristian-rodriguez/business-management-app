import { getUiLocale } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { ok, readJson, route } from "@/lib/http";
import { productSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { createProduct } from "@/server/ledger";

export const POST = route(async (req) => {
  const ctx = await requireApi(can.manageCatalog);
  const data = productSchema.parse(await readJson(req));
  if (data.unit === "SERVICE") data.trackStock = false;
  const product = await createProduct({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, { ...data, businessId: ctx.business.id, stockQty: data.trackStock ? data.stockQty : 0 });
  return ok({ id: product.id }, 201);
});
