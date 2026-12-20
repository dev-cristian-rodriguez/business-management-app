import { getUiLocale } from "@/i18n/server";
import { ok, readJson, route } from "@/lib/http";
import { cashClosingSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { closeCashRegister } from "@/server/ledger";

/** Save a cash-register closing ("cierre de caja") for a business day. */
export const POST = route(async (req) => {
  const ctx = await requireApi();
  const input = cashClosingSchema.parse(await readJson(req));
  return ok(await closeCashRegister({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, input), 201);
});
