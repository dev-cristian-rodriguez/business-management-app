import { createHash } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/http";
import { registerSchema } from "@/lib/validators";
import { deleteAccount, requestPasswordReset, resetPasswordWithToken, sendVerificationEmail, verifyEmailToken } from "@/server/account";
import { setMailer, type Mailer, type MailMessage } from "@/server/mail";
import { passwordResetEmail } from "@/server/mail/templates";
import { hashPassword, verifyPassword } from "@/server/password";
import { exportBusinessData } from "@/server/queries/accountExport";
import { consumeToken, issueToken, TOKEN_TTL_MS } from "@/server/tokens";
import { createBusiness, createSale } from "@/server/ledger";
import { client, newBusiness, prisma, product, sale } from "./helpers";

/** Collects every email instead of delivering it. */
class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  async send(msg: MailMessage) {
    this.sent.push(msg);
    return { id: String(this.sent.length) };
  }
}
let mail: FakeMailer;
beforeEach(() => {
  mail = new FakeMailer();
  setMailer(mail);
});
afterAll(async () => {
  setMailer(null);
  await prisma.$disconnect();
});

const fails = async (p: Promise<unknown>, status: number, key: string) => {
  const e = await p.then(() => null, (x) => x);
  expect(e).toBeInstanceOf(AppError);
  expect([(e as AppError).status, (e as AppError).message]).toEqual([status, key]);
};
const tokenIn = (m: MailMessage) => new URL(m.text.match(/https?:\/\/\S+/)![0]).searchParams.get("token")!;

describe("one-time tokens", () => {
  it("stores only the hash, works once, rejects other kinds", async () => {
    const { user } = await newBusiness();
    const token = await issueToken(user.id, "PASSWORD_RESET");
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const row = await prisma.authToken.findFirstOrThrow({ where: { userId: user.id } });
    expect(row.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(row.tokenHash).not.toContain(token);
    expect(await consumeToken(token, "EMAIL_VERIFY")).toBeNull();
    expect(await consumeToken(token, "PASSWORD_RESET")).toBe(user.id);
    expect(await consumeToken(token, "PASSWORD_RESET")).toBeNull();
    expect(await consumeToken("garbage", "PASSWORD_RESET")).toBeNull();
  });

  it("expires after its TTL (60 minutes for resets, 7 days for verification)", async () => {
    const { user } = await newBusiness();
    const issuedAt = new Date();
    const reset = await issueToken(user.id, "PASSWORD_RESET", issuedAt);
    const verify = await issueToken(user.id, "EMAIL_VERIFY", issuedAt);
    const later = (ms: number) => new Date(issuedAt.getTime() + ms);
    expect(await consumeToken(reset, "PASSWORD_RESET", later(TOKEN_TTL_MS.PASSWORD_RESET + 1000))).toBeNull();
    expect(TOKEN_TTL_MS.PASSWORD_RESET).toBe(60 * 60_000);
    expect(await consumeToken(verify, "EMAIL_VERIFY", later(6 * 86_400_000))).toBe(user.id);
  });

  it("issuing a new token invalidates older unused ones of the same kind only", async () => {
    const { user } = await newBusiness();
    const first = await issueToken(user.id, "PASSWORD_RESET");
    const verify = await issueToken(user.id, "EMAIL_VERIFY");
    const second = await issueToken(user.id, "PASSWORD_RESET");
    expect(await consumeToken(first, "PASSWORD_RESET")).toBeNull();
    expect(await consumeToken(second, "PASSWORD_RESET")).toBe(user.id);
    expect(await consumeToken(verify, "EMAIL_VERIFY")).toBe(user.id);
  });

  it("concurrent use of one token succeeds exactly once", async () => {
    const { user } = await newBusiness();
    const token = await issueToken(user.id, "PASSWORD_RESET");
    const results = await Promise.all(Array.from({ length: 5 }, () => consumeToken(token, "PASSWORD_RESET")));
    expect(results.filter(Boolean)).toHaveLength(1);
  });
});

describe("password reset and email verification", () => {
  it("emails a reset link only when the account exists; the link resets, verifies and notifies", async () => {
    const { user } = await newBusiness();
    await prisma.user.update({ where: { id: user.id }, data: { locale: "es", mustChangePassword: true } });
    expect(await requestPasswordReset(`nobody-${user.id}@test.local`)).toBe(false);
    expect(mail.sent).toHaveLength(0);

    expect(await requestPasswordReset(user.email)).toBe(true);
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to).toBe(user.email);
    expect(mail.sent[0].subject).toContain("Restablece"); // recipient's language
    expect(mail.sent[0].html).toContain("/reset-password?token=");

    await fails(resetPasswordWithToken("x".repeat(43), "newpassword1"), 400, "account.invalidResetLink");
    const token = tokenIn(mail.sent[0]);
    expect(await resetPasswordWithToken(token, "newpassword1")).toBe(user.id);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(await verifyPassword("newpassword1", after.passwordHash)).toBe(true);
    expect(after.mustChangePassword).toBe(false);
    expect(after.emailVerifiedAt).not.toBeNull();
    expect(mail.sent.at(-1)!.subject).toContain("contraseña"); // password-changed notice
    await fails(resetPasswordWithToken(token, "another-pass"), 400, "account.invalidResetLink");
  });

  it("verification email confirms the address once", async () => {
    const { user } = await newBusiness();
    await sendVerificationEmail({ ...user, locale: "pt" });
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].subject).toContain("Confirme");
    expect(mail.sent[0].text).toContain("/verify-email?token=");
    const token = tokenIn(mail.sent[0]);
    expect(await verifyEmailToken(token)).toBe(true);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerifiedAt).not.toBeNull();
    expect(await verifyEmailToken(token)).toBe(false);
  });

  it("templates escape user input in HTML", () => {
    const m = passwordResetEmail({ name: "<script>x</script>", email: "a@b.co", locale: "en" }, "https://app.test/reset-password?token=abc");
    expect(m.html).not.toContain("<script>");
    expect(m.text).toContain("https://app.test/reset-password?token=abc");
    expect(m.subject).toBe("Reset your Business Management password");
  });

  it("sign-up requires accepting the terms", () => {
    const base = { name: "Ana", email: "ana@test.local", password: "12345678", businessName: "Tienda", businessCategory: "Tienda" };
    expect(registerSchema.safeParse(base).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, acceptTerms: true }).success).toBe(true);
  });
});

describe("account deletion", () => {
  async function withPassword(userId: string, pw = "secret-123") {
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(pw) } });
    return pw;
  }

  it("requires the current password", async () => {
    const { user } = await newBusiness();
    await withPassword(user.id);
    await fails(deleteAccount(user.id, "wrong"), 400, "auth.wrongCurrentPassword");
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);
  });

  it("refuses while the user owns a business with other members", async () => {
    const { user, business } = await newBusiness("Shared");
    const pw = await withPassword(user.id);
    const other = await prisma.user.create({ data: { name: "Emp", email: `e-${user.id}@test.local`, passwordHash: "x" } });
    await prisma.membership.create({ data: { userId: other.id, businessId: business.id, role: "EMPLOYEE" } });
    await fails(deleteAccount(user.id, pw), 409, "account.ownerWithMembers");
    expect(await prisma.business.count({ where: { id: business.id } })).toBe(1);
  });

  it("deletes solo businesses with all their data, keeps other people's businesses", async () => {
    const { user, business, actor, other: category } = await newBusiness("Solo");
    const pw = await withPassword(user.id);
    const p = await product(actor);
    const c = await client(actor);
    await createSale(actor, sale({ items: [{ productId: p.id, quantity: 1, unitPrice: 10_000 }], status: "CREDIT", clientId: c.id }));
    await prisma.recurringExpense.create({ data: { businessId: business.id, description: "Arriendo", amount: 100_000, categoryId: category.id, nextDate: "2027-01-01" } });
    await prisma.session.create({ data: { id: `s-${user.id}`, userId: user.id, expiresAt: new Date(Date.now() + 86_400_000) } });
    await issueToken(user.id, "EMAIL_VERIFY");

    // Also an employee of someone else's business: that business survives.
    const boss = await prisma.user.create({ data: { name: "Boss", email: `b-${user.id}@test.local`, passwordHash: "x" } });
    const theirs = await createBusiness(boss.id, { name: "Theirs", category: "Otro" });
    await prisma.membership.create({ data: { userId: user.id, businessId: theirs.id, role: "EMPLOYEE" } });

    expect(await deleteAccount(user.id, pw)).toEqual({ deletedBusinesses: 1 });
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(0);
    expect(await prisma.business.count({ where: { id: business.id } })).toBe(0);
    expect(await prisma.transaction.count({ where: { businessId: business.id } })).toBe(0);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.authToken.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.business.count({ where: { id: theirs.id } })).toBe(1);
    expect(await prisma.membership.count({ where: { businessId: theirs.id } })).toBe(1);
  });
});

describe("data export", () => {
  it("contains the business records and no password hashes", async () => {
    const { user, business, actor } = await newBusiness("Export");
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword("very-secret") } });
    const p = await product(actor, { name: "Arroz" });
    await createSale(actor, sale({ items: [{ productId: p.id, quantity: 2, unitPrice: 10_000 }] }));
    const data = await exportBusinessData(business.id);
    expect(data.business.id).toBe(business.id);
    expect(data.members).toEqual([expect.objectContaining({ name: "Tester", email: user.email, role: "OWNER" })]);
    expect(data.products.map((x) => x.name)).toEqual(["Arroz"]);
    expect(data.transactions).toHaveLength(1);
    expect(data.transactions[0].items).toHaveLength(1);
    expect(data.transactions[0].payments.length).toBeGreaterThan(0);
    expect(data.expenseCategories.length).toBeGreaterThan(0);
    const json = JSON.stringify(data);
    expect(json).not.toMatch(/passwordHash|scrypt\$|tokenHash/);
  });
});
