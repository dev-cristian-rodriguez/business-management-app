import { getUiLocale } from "@/i18n/server";
import { ok, readJson, route } from "@/lib/http";
import { saleSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { createSale } from "@/server/ledger";

export const POST = route(async (req) => {
  const ctx = await requireApi();
  const t = await createSale({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, saleSchema.parse(await readJson(req)));
  return ok({ id: t.id, number: t.number, amount: t.amount }, 201);
});
