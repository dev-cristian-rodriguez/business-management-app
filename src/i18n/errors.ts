import { getLocale, getTranslations } from "next-intl/server";
import { formatCOP } from "@/lib/format";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";

export type ErrorParams = Record<string, string | number>;

/**
 * Translates an error key from the `errors` namespace into the request's language.
 * Unknown keys are returned unchanged (so a plain sentence still reaches the user).
 * Numeric params whose name starts with "amount" are formatted as COP for that locale.
 */
export async function translateError(key: string, params?: ErrorParams, locale?: Locale): Promise<string> {
  try {
    const current = await getLocale();
    const l: Locale = locale ?? (isLocale(current) ? current : DEFAULT_LOCALE);
    const t = await getTranslations({ locale: l, namespace: "errors" });
    if (!t.has(key)) return key;
    const values = Object.fromEntries(Object.entries(params ?? {}).map(([k, v]) => [k, typeof v === "number" && k.startsWith("amount") ? formatCOP(v, l) : v]));
    return t(key, values);
  } catch {
    return key; // outside a request (tests, scripts)
  }
}

/** True when `key` exists in the `errors` namespace for the request's language. */
export async function hasErrorKey(key: string): Promise<boolean> {
  try {
    return (await getTranslations("errors")).has(key);
  } catch {
    return false;
  }
}
