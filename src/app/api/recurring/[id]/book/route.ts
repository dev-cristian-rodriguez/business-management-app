import { getUiLocale } from "@/i18n/server";
import { z } from "zod";
import { can } from "@/lib/catalog";
import { AppError, ok, readJson, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { bookRecurring } from "@/server/ledger";

/** Register the due occurrence as an expense ({ skip: true } advances it without booking). */
export const POST = route(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi();
  const { skip } = z.object({ skip: z.boolean().default(false) }).parse(await readJson(req));
  if (skip && !can.manageCatalog(ctx.role)) throw new AppError("auth.forbidden", 403);
  const r = await bookRecurring({ businessId: ctx.business.id, userId: ctx.user.id, locale: await getUiLocale() }, (await params).id, { skip });
  return ok({ id: r.transaction?.id ?? null, number: r.transaction?.number ?? null, nextDate: r.nextDate });
});
