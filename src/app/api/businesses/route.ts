import { AppError, ok, readJson, route } from "@/lib/http";
import { businessSchema } from "@/lib/validators";
import { getUserOnly } from "@/server/auth";
import { createBusiness } from "@/server/ledger";

export const POST = route(async (req) => {
  const me = await getUserOnly();
  if (!me) throw new AppError("Inicia sesión para continuar", 401);
  const input = businessSchema.parse(await readJson(req));
  return ok(await createBusiness(me.id, input), 201);
});
