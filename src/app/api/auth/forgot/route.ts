import { after } from "next/server";
import { ok, readJson, route } from "@/lib/http";
import { forgotPasswordSchema } from "@/lib/validators";
import { requestPasswordReset } from "@/server/account";
import { rateLimit } from "@/server/auth";

/**
 * Starts a password reset. Always answers the same 200, whether or not the account exists, and
 * sends the email after the response so timing doesn't reveal it either (no account enumeration).
 */
export const POST = route(async (req) => {
  const { email } = forgotPasswordSchema.parse(await readJson(req));
  await rateLimit("forgot", { account: email, max: 5, accountMax: 3, windowMs: 60 * 60_000 });
  after(() => requestPasswordReset(email).catch((e) => console.error("[forgot] reset email failed", e)));
  return ok({ ok: true });
});
