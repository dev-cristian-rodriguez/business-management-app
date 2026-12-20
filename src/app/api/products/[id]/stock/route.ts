import { getUiLocale } from "@/i18n/server";
import { ok, readJson, route } from "@/lib/http";
import { stockAdjustSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { adjustStock } from "@/server/ledger";

/** "Actualizar unidades" — any team member can count stock. */
export const POST = route(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi();
  const input = stockAdjustSchema.parse(await readJson(req));
  return ok(await adjustStock({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, (await params).id, input));
});
