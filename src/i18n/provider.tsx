import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { BUSINESS_TZ } from "@/lib/dates";
import { getUiLocale } from "./server";

/** Makes translations and the active locale available to client components. */
export async function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, messages] = await Promise.all([getUiLocale(), getMessages()]);
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone={BUSINESS_TZ}>
      {children}
    </NextIntlClientProvider>
  );
}
