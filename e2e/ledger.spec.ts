import { expect, test, type Page } from "@playwright/test";
import { copEn, createProduct, loginAs, OWNER, uid } from "./helpers";

test.beforeEach(async ({ page }) => {
  await loginAs(page, OWNER, "en");
});

/** Opens "More options" in the sale checkout and names the sale so we can find it later. */
async function nameSale(page: Page, description: string) {
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("textbox", { name: /^Description/ }).fill(description);
}

test("free sale shows up in Balance", async ({ page }) => {
  const description = `E2E free sale ${uid()}`;
  await page.goto("/ventas/nueva?tipo=libre");
  await page.getByRole("textbox", { name: /^Amount/ }).fill("23500");
  await nameSale(page, description);
  await page.getByRole("button", { name: /Create sale/ }).click();

  await expect(page).toHaveURL(/\/balance/);
  await expect(page.getByText(description)).toBeVisible();
});

test("product sale shows up in Balance", async ({ page }) => {
  // A fresh product per run keeps the test independent of the seed's stock levels.
  const name = `E2E Product ${uid()}`;
  await createProduct(page.request, name, 12_000);
  const description = `E2E product sale ${uid()}`;

  await page.goto("/ventas/nueva");
  await page.getByPlaceholder("Search by name or code").fill(name);
  const card = page.getByRole("listitem").filter({ hasText: name });
  await card.getByRole("button", { name: "Increase" }).click();
  await card.getByRole("button", { name: "Increase" }).click();
  await page.getByRole("button", { name: /Add products/ }).click();
  await page.getByRole("button", { name: /Confirm/ }).click();

  await nameSale(page, description);
  await page.getByRole("button", { name: /Create sale/ }).click();

  await expect(page).toHaveURL(/\/balance/);
  const row = page.getByRole("link").filter({ hasText: description });
  await expect(row).toBeVisible();
  await expect(row).toContainText(copEn(24_000));
});

test("record an expense", async ({ page }) => {
  const description = `E2E expense ${uid()}`;
  await page.goto("/gastos/nuevo");

  await page.getByRole("button", { name: /^Expense category/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Transport/ }).click();
  await page.getByRole("textbox", { name: /^Amount/ }).fill("8000");
  await page.getByRole("textbox", { name: /^Description/ }).fill(description);
  await page.getByRole("button", { name: "Create expense" }).click();

  await expect(page).toHaveURL(/\/balance.*tab=egresos/);
  await expect(page.getByText(description)).toBeVisible();
});

test("credit sale creates a debt and a partial payment reduces it", async ({ page }) => {
  const client = `E2E Client ${uid()}`;
  await page.goto("/ventas/nueva?tipo=libre");
  await page.getByRole("radio", { name: "Debt" }).click();
  await page.getByRole("textbox", { name: /^Amount/ }).fill("50000");

  // Create the customer inline from the picker.
  await page.getByRole("button", { name: /^Customer/ }).click();
  const picker = page.getByRole("dialog");
  await picker.getByRole("button", { name: "Create customer" }).click();
  await picker.getByRole("textbox", { name: /^Name/ }).fill(client);
  await picker.getByRole("button", { name: "Save" }).click();
  await expect(picker).toBeHidden();

  await page.getByRole("button", { name: /Create sale/ }).click();

  // Credit sales land on the customer's debt page.
  await expect(page).toHaveURL(/\/deudas\/cobrar\//);
  await expect(page.getByRole("heading", { name: client })).toBeVisible();
  await expect(page.getByText(copEn(50_000)).first()).toBeVisible();

  await page.getByRole("button", { name: "Record payment" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("textbox", { name: /^Payment amount/ }).fill("20000");
  await sheet.getByRole("button", { name: `Record payment of ${copEn(20_000)}` }).click();
  await expect(sheet).toBeHidden();

  // Outstanding balance is now 30,000 ("of $50,000" stays as the original amount).
  await expect(page.getByText(copEn(30_000), { exact: true }).first()).toBeVisible();
  await expect(page.getByText(`of ${copEn(50_000)}`)).toBeVisible();
});
