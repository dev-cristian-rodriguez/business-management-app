/** Supported UI languages. English is the default; the user's choice is saved on their account. */
export const LOCALES = ["en", "es", "pt"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
/** Pre-login choice (and fallback when the account has none). */
export const LOCALE_COOKIE = "bm_locale";

export const LOCALE_NAME: Record<Locale, string> = { en: "English", es: "Español", pt: "Português" };
/** BCP 47 tag used for <html lang> and Intl formatting. */
export const LOCALE_TAG: Record<Locale, string> = { en: "en-US", es: "es-CO", pt: "pt-BR" };

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** Best match for an Accept-Language header ("pt-BR,pt;q=0.9,en;q=0.8" → "pt"). */
export function matchAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return ranked.map((r) => r.lang).find(isLocale) ?? null;
}

/**
 * Message namespaces (one JSON file per namespace and locale under /messages).
 * Components use `useTranslations("<namespace>")` / `getTranslations("<namespace>")`.
 */
export const NAMESPACES = [
  "common",
  "catalog",
  "errors",
  "auth",
  "shell",
  "home",
  "settings",
  "balance",
  "transactions",
  "debts",
  "cash",
  "inventory",
  "sales",
  "expenses",
  "contacts",
  "quotes",
  "search",
  "exports",
  "account",
  "legal",
  "audit",
  "reports",
] as const;
export type Namespace = (typeof NAMESPACES)[number];
