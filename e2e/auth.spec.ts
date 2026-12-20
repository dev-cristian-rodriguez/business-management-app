import { expect, test } from "@playwright/test";
import { OWNER, registerNewOwner, setLocale, setLocaleCookie, uid, visibleLink } from "./helpers";

test.beforeEach(async ({ context }) => {
  await setLocaleCookie(context, "en");
});

test("login and logout", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);

  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel(/^Password/).fill(OWNER.password);
  await page.getByRole("button", { name: "Log in" }).click();

  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  // The account may have a saved language from an earlier run: pin English and reload.
  await setLocale(page.request, "en");
  await page.reload();
  await expect(visibleLink(page, "Home")).toBeVisible();

  // "More" holds the logout button on every viewport.
  await page.goto("/mas");
  await page.getByRole("button", { name: "Log out" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/login/);

  // The session is gone: protected pages bounce back to login.
  await page.goto("/balance");
  await expect(page).toHaveURL(/\/login/);
});

test("wrong password shows an error and stays on login", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(OWNER.email);
  await page.getByLabel(/^Password/).fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel(/^Password/)).toBeVisible();
});

test("forgot password answers the same for known and unknown emails", async ({ page, request }) => {
  // A fresh account per run: the endpoint allows only a few requests per email per hour.
  const owner = await registerNewOwner();
  await owner.api.dispose();
  /** Submits the form and returns the visible confirmation, with the email itself masked out. */
  async function submit(email: string) {
    await page.goto("/olvide-contrasena");
    await page.getByLabel("Email").fill(email);
    const response = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/api/auth/"));
    await page.locator("form button[type=submit]").click();
    const res = await response;
    // The form is replaced by the confirmation.
    await expect(page.getByLabel("Email")).toHaveCount(0);
    const text = (await page.locator("body").innerText()).replaceAll(email, "<email>");
    return { status: res.status(), text };
  }

  const known = await submit(owner.email);
  const unknown = await submit(`nobody-${uid()}@example.com`);
  expect(known.status).toBeLessThan(300);
  expect(unknown.status).toBe(known.status);
  expect(unknown.text).toBe(known.text);

  // The API itself gives the same answer too.
  const [a, b] = await Promise.all([owner.email, `nobody-${uid()}@example.com`].map((email) => request.post("/api/auth/forgot", { data: { email } })));
  expect(b.status()).toBe(a.status());
  expect(await b.json()).toEqual(await a.json());
});

test("health endpoint is ok", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { status: string; db: string };
  expect(body.status).toBe("ok");
  expect(body.db).toBe("ok");
  expect(res.headers()["cache-control"]).toContain("no-store");
});
