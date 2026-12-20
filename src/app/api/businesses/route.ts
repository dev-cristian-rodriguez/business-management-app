import { AppError, ok, readJson, route } from "@/lib/http";
import { businessSchema } from "@/lib/validators";
import { getUserOnly } from "@/server/auth";
import { getUiLocale } from "@/i18n/server";
import { createBusiness } from "@/server/ledger";

export const POST = route(async (req) => {
  const me = await getUserOnly();
  if (!me) throw new AppError("auth.signInRequired", 401);
  const input = businessSchema.parse(await readJson(req));
  return ok(await createBusiness(me.id, input, undefined, await getUiLocale()), 201);
});
