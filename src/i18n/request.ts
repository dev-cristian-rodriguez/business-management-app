import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { BUSINESS_TZ } from "@/lib/dates";
import { getUserOnly } from "@/server/auth";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, matchAcceptLanguage, type Locale } from "./config";
import { loadMessages } from "./messages";

/** Account preference → cookie (pre-login choice) → browser language → English. */
export async function resolveLocale(): Promise<Locale> {
  const user = await getUserOnly().catch(() => null);
  if (user && isLocale(user.locale)) return user.locale;
  const cookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(cookie)) return cookie;
  return matchAcceptLanguage((await headers()).get("accept-language")) ?? DEFAULT_LOCALE;
}

export default getRequestConfig(async () => {
  const locale = await resolveLocale();
  return { locale, messages: await loadMessages(locale), timeZone: BUSINESS_TZ };
});
