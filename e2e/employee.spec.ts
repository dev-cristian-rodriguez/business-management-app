import { expect, test } from "@playwright/test";
import { createFreeSale, EMPLOYEE, loginAs } from "./helpers";

test("employee sees no edit/delete actions and the API refuses the delete", async ({ page }) => {
  await loginAs(page, EMPLOYEE, "en");
  // Employees can record sales; they just can't change or delete them afterwards.
  const sale = await createFreeSale(page.request, 9_000);

  await page.goto(`/transacciones/${sale.id}`);
  await expect(page.getByRole("link", { name: "Receipt" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);

  const res = await page.request.delete(`/api/transactions/${sale.id}`);
  expect(res.status()).toBe(403);

  // Still there.
  await page.reload();
  await expect(page.getByRole("link", { name: "Receipt" })).toBeVisible();
});
