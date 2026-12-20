import type { AbstractIntlMessages } from "next-intl";
import { NAMESPACES, type Locale } from "./config";

/** Loads and merges every namespace file for a locale: { common: {...}, balance: {...}, ... }. */
export async function loadMessages(locale: Locale): Promise<AbstractIntlMessages> {
  const entries = await Promise.all(NAMESPACES.map(async (ns) => [ns, (await import(`../../messages/${locale}/${ns}.json`)).default] as const));
  return Object.fromEntries(entries);
}
