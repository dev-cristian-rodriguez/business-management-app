import { ok, route } from "@/lib/http";
import { destroySession } from "@/server/auth";

export const POST = route(async () => {
  await destroySession();
  return ok({ ok: true });
});
