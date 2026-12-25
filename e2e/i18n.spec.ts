import { expect, test } from "@playwright/test";
import { loginAs, OWNER, setLocale, visibleLink } from "./helpers";

/** Navigation labels per language (messages/<locale>/shell.json → nav). */
const NAV = {
  en: { home: "Home", debts: "Debts", inventory: "Inventory" },
  es: { home: "Inicio", debts: "Deudas", inventory: "Inventario" },
  pt: { home: "Início", debts: "Dívidas", inventory: "Estoque" },
} as const;

test.afterEach(async ({ page }) => {
  // The language is saved on the shared demo account: always leave it in English.
  await setLocale(page.request, "en");
});

test("switching language translates the navigation", async ({ page }) => {
  await loginAs(page, OWNER, "en");
  await page.goto("/");
  for (const label of Object.values(NAV.en)) await expect(visibleLink(page, label)).toBeVisible();

  for (const locale of ["es", "pt", "en"] as const) {
    await setLocale(page.request, locale);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${locale}`));
    for (const label of Object.values(NAV[locale])) await expect(visibleLink(page, label)).toBeVisible();
  }
});

test("language picker on the login page starts in Spanish and translates it before signing in", async ({ page, context }) => {
  await context.clearCookies();
  await page.goto("/login");
  // No saved choice: Spanish, even though the test browser is in English (playwright.config.ts).
  await expect(page.getByRole("button", { name: "Iniciar sesión" })).toBeVisible();
  await page.getByLabel("Idioma").selectOption("en");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await page.getByLabel("Language").selectOption("es");
  await expect(page.getByRole("button", { name: "Iniciar sesión" })).toBeVisible();
});
