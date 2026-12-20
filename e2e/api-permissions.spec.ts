import { expect, test, type APIRequestContext } from "@playwright/test";
import { anonymousApi, apiAs, createFreeSale, EMPLOYEE, registerNewOwner, uid } from "./helpers";

/**
 * Server-side authorization, checked straight against the API (no UI): roles inside a
 * business, and isolation between businesses. Runs on the desktop project only (see
 * playwright.config.ts): the viewport doesn't matter here.
 */
test.describe("API permissions", () => {
  let employee: APIRequestContext;
  let saleId: string;

  test.beforeAll(async () => {
    employee = await apiAs(EMPLOYEE);
    // A transaction in the employee's business (employees may record sales).
    saleId = (await createFreeSale(employee, 7_000)).id;
  });

  test.afterAll(async () => {
    await employee?.dispose();
  });

  test.describe("employee", () => {
    test("cannot delete or edit transactions", async () => {
      expect((await employee.delete(`/api/transactions/${saleId}`)).status()).toBe(403);
      expect((await employee.patch(`/api/transactions/${saleId}`, { data: { description: "hacked" } })).status()).toBe(403);
    });

    test("cannot manage products or the catalog", async () => {
      const product = { name: `E2E forbidden ${uid()}`, salePrice: 1_000, costPrice: 500 };
      expect((await employee.post("/api/products", { data: product })).status()).toBe(403);
      expect((await employee.patch("/api/products/does-not-matter", { data: { name: "x" } })).status()).toBe(403);
      expect((await employee.delete("/api/products/does-not-matter")).status()).toBe(403);
      expect((await employee.post("/api/categories", { data: { name: `E2E cat ${uid()}`, icon: "other" } })).status()).toBe(403);
    });

    test("cannot manage the team", async () => {
      const member = { email: `e2e-${uid()}@example.com`, name: "Nope", password: "password-123", role: "EMPLOYEE" };
      expect((await employee.post("/api/members", { data: member })).status()).toBe(403);
      expect((await employee.patch("/api/members/does-not-matter", { data: { role: "OWNER" } })).status()).toBe(403);
      expect((await employee.delete("/api/members/does-not-matter")).status()).toBe(403);
    });

    test("cannot export the business data", async () => {
      expect((await employee.get("/api/account/export")).status()).toBe(403);
    });

    test("can still record sales", async () => {
      await createFreeSale(employee, 1_000);
    });
  });

  test.describe("user of another business", () => {
    test("gets 404 for the demo business's transactions", async () => {
      const outsider = await registerNewOwner();
      try {
        expect((await outsider.api.delete(`/api/transactions/${saleId}`)).status()).toBe(404);
        expect((await outsider.api.patch(`/api/transactions/${saleId}`, { data: { description: "hacked" } })).status()).toBe(404);
      } finally {
        await outsider.api.dispose();
      }
      // The sale is untouched: its business still sees it.
      expect((await employee.get(`/transacciones/${saleId}`)).status()).toBe(200);
    });
  });

  test.describe("unauthenticated", () => {
    test("gets 401 from the API", async () => {
      const anon = await anonymousApi();
      try {
        const res = await anon.post("/api/sales", { data: {} });
        expect(res.status()).toBe(401);
        expect((await anon.get("/api/account/export")).status()).toBe(401);
      } finally {
        await anon.dispose();
      }
    });
  });
});
