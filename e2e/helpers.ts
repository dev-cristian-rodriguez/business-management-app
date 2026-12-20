import { expect, request as playwrightRequest, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

/** Seeded demo accounts (prisma/seed.ts). Password is the same for both. */
export const OWNER = { email: "demo@negocio.co", password: "demo1234" } as const;
export const EMPLOYEE = { email: "santiago@negocio.co", password: "demo1234" } as const;

export type Locale = "en" | "es" | "pt";
export const LOCALE_COOKIE = "bm_locale";

export const baseURL = () => process.env.E2E_BASE_URL ?? "http://localhost:3100";

/** Unique suffix so repeated runs against the same database never collide. */
export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Today as YYYY-MM-DD in the business time zone (America/Bogota), like the app. */
export function todayBogota(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** COP as the English UI shows it: 30000 → "$30,000". */
export const copEn = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Pre-login language: the app reads the `bm_locale` cookie before there is a session. */
export async function setLocaleCookie(context: BrowserContext, locale: Locale = "en") {
  await context.addCookies([{ name: LOCALE_COOKIE, value: locale, url: baseURL(), sameSite: "Lax" }]);
}

/**
 * Saves the UI language on the signed-in account (and in the cookie). The account preference
 * wins over the cookie, so tests that sign in always pin English first.
 */
export async function setLocale(api: APIRequestContext, locale: Locale) {
  const res = await api.post("/api/locale", { data: { locale } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Storage state holding only the language cookie (for fresh API clients). */
function localeState(locale: Locale) {
  const { hostname } = new URL(baseURL());
  return { cookies: [{ name: LOCALE_COOKIE, value: locale, domain: hostname, path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const }], origins: [] };
}

/** A fresh, signed-out API client (English). Dispose it when done. */
export async function anonymousApi(): Promise<APIRequestContext> {
  return playwrightRequest.newContext({ baseURL: baseURL(), storageState: localeState("en") });
}

/** Signs in through the API; the session cookie lands in whatever context owns `api`. */
export async function apiLogin(api: APIRequestContext, user: { email: string; password: string }) {
  const res = await api.post("/api/auth/login", { data: user });
  expect(res.status(), `login ${user.email}: ${await res.text()}`).toBe(200);
}

/** Signs a page's browser context in (API login, no UI) with English pinned. */
export async function loginAs(page: Page, user: { email: string; password: string }, locale: Locale = "en") {
  await setLocaleCookie(page.context(), locale);
  await apiLogin(page.request, user);
  await setLocale(page.request, locale);
}

/** A standalone API client (own cookie jar) signed in as `user`. Dispose it when done. */
export async function apiAs(user: { email: string; password: string }): Promise<APIRequestContext> {
  const api = await playwrightRequest.newContext({ baseURL: baseURL(), storageState: localeState("en") });
  await apiLogin(api, user);
  await setLocale(api, "en");
  return api;
}

/** Registers a brand-new account (it owns a brand-new business) and returns a client signed in as it. */
export async function registerNewOwner(): Promise<{ api: APIRequestContext; email: string; password: string }> {
  const api = await playwrightRequest.newContext({ baseURL: baseURL(), storageState: localeState("en") });
  const email = `e2e-${uid()}@example.com`;
  const password = "e2e-password-123";
  const res = await api.post("/api/auth/register", {
    data: { name: "E2E Owner", email, password, businessName: `E2E Shop ${uid()}`, businessCategory: "Other", acceptTerms: true },
  });
  expect(res.status(), `register: ${await res.text()}`).toBe(201);
  return { api, email, password };
}

/** Records a paid free sale through the API and returns its id. */
export async function createFreeSale(api: APIRequestContext, amount: number, description = `E2E sale ${uid()}`): Promise<{ id: string; number: number }> {
  const res = await api.post("/api/sales", {
    data: { mode: "free", date: todayBogota(), status: "PAID", items: [], amount, discount: 0, payments: [{ method: "CASH", amount }], description },
  });
  expect(res.status(), `create sale: ${await res.text()}`).toBe(201);
  return (await res.json()) as { id: string; number: number };
}

/** Creates an in-stock product through the API (owner/admin only) and returns its id. */
export async function createProduct(api: APIRequestContext, name: string, salePrice = 12_000): Promise<string> {
  const res = await api.post("/api/products", { data: { name, salePrice, costPrice: Math.round(salePrice * 0.6), stockQty: 100, unit: "UNIT", trackStock: true } });
  expect(res.status(), `create product: ${await res.text()}`).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

/** Visible element among duplicates (the mobile bottom nav and the desktop sidebar both render links). */
export const visibleLink = (page: Page, name: string) => page.getByRole("link", { name, exact: true }).filter({ visible: true }).first();
