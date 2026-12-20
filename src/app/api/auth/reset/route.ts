import { ok, readJson, route } from "@/lib/http";
import { resetPasswordSchema } from "@/lib/validators";
import { resetPasswordWithToken } from "@/server/account";
import { createSession, rateLimit, revokeSessions } from "@/server/auth";

/** Sets a new password from an emailed link, signs out every device and signs this one in. */
export const POST = route(async (req) => {
  await rateLimit("reset", { max: 10 });
  const { token, password } = resetPasswordSchema.parse(await readJson(req));
  const userId = await resetPasswordWithToken(token, password);
  await revokeSessions(userId, false);
  await createSession(userId);
  return ok({ ok: true });
});
