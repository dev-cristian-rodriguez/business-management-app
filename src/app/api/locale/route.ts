import { cookies } from "next/headers";
import { z } from "zod";
import { LOCALE_COOKIE, LOCALES } from "@/i18n/config";
import { prisma } from "@/lib/db";
import { ok, readJson, route } from "@/lib/http";
import { getUserOnly } from "@/server/auth";

const schema = z.object({ locale: z.enum(LOCALES) });

/** Sets the UI language: saved on the account when signed in, and always in a cookie (pre-login choice). */
export const POST = route(async (req) => {
  const { locale } = schema.parse(await readJson(req));
  const me = await getUserOnly();
  if (me) await prisma.user.update({ where: { id: me.id }, data: { locale } });
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
  return ok({ ok: true, locale });
});
