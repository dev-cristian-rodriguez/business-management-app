import "server-only";
import { getLocale } from "next-intl/server";
import { createFormatter } from "@/lib/format";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";

export async function getUiLocale(): Promise<Locale> {
  const l = await getLocale();
  return isLocale(l) ? l : DEFAULT_LOCALE;
}

/** Formatter bound to the active UI language (server components / route handlers). */
export async function getFmt() {
  return createFormatter(await getUiLocale());
}
