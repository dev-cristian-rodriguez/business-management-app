import { getUiLocale } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { ok, readJson, route } from "@/lib/http";
import { recurringSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { createRecurring } from "@/server/ledger";

export const POST = route(async (req) => {
  const ctx = await requireApi(can.manageCatalog);
  const input = recurringSchema.parse(await readJson(req));
  return ok(await createRecurring({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, input), 201);
});
