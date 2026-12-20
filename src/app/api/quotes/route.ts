import { getUiLocale } from "@/i18n/server";
import { ok, readJson, route } from "@/lib/http";
import { quoteSchema } from "@/lib/validators";
import { requireApi } from "@/server/auth";
import { createQuote } from "@/server/ledger";

export const POST = route(async (req) => {
  const ctx = await requireApi();
  const q = await createQuote({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, quoteSchema.parse(await readJson(req)));
  return ok({ id: q.id, number: q.number }, 201);
});
