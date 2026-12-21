import { z } from "zod";

// Custom messages are keys of the `errors` namespace (translated in src/lib/http.ts).
import { CATEGORY_ICONS, PAYMENT_METHODS, PRODUCT_ICONS, UNITS } from "./catalog";
import { isDateKey, isTime } from "./dates";

const MAX_COP = 2_000_000_000;
const id = z.string().trim().min(1).max(64);
const optId = z
  .string()
  .trim()
  .max(64)
  .optional()
  .nullable()
  .transform((v) => v || null);
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => v || null);
const name = z.string().trim().min(1, "validation.nameRequired").max(120);
const cop = z.number().int("validation.amountInteger").positive("validation.amountPositive").max(MAX_COP);
const cop0 = z.number().int().min(0).max(MAX_COP);
/** Quantity with up to 3 decimals. */
const qty = z
  .number()
  .positive("validation.quantityPositive")
  .max(10_000_000)
  .refine((n) => Math.abs(Math.round(n * 1000) - n * 1000) < 1e-6, "validation.maxDecimals");
const qty0 = z.number().min(0).max(10_000_000).refine((n) => Math.abs(Math.round(n * 1000) - n * 1000) < 1e-6, "validation.maxDecimals");
const dateKey = z.string().refine(isDateKey, "validation.invalidDate");
const time = z.string().refine(isTime, "validation.invalidTime").optional().nullable();
const method = z.enum(PAYMENT_METHODS);
const payments = z.array(z.object({ method, amount: cop })).min(1).max(8);

// ── Auth / account ─────────────────────────────────────
export const email = z.string().trim().toLowerCase().email("validation.invalidEmail").max(160);
export const password = z.string().min(8, "validation.passwordMin").max(200);

export const registerSchema = z.object({
  name,
  email,
  password,
  businessName: z.string().trim().min(1, "validation.businessNameRequired").max(120),
  businessCategory: z.string().trim().min(1, "validation.businessTypeRequired").max(80),
  /** Terms of Service + Privacy Policy (Ley 1581 de 2012): must be explicitly accepted. */
  acceptTerms: z.literal(true, { error: "account.termsRequired" }),
});
export const loginSchema = z.object({ email, password: z.string().min(1, "validation.passwordRequired").max(200) });
export const accountSchema = z
  .object({ name: name.optional(), currentPassword: z.string().max(200).optional(), newPassword: password.optional() })
  .refine((v) => !v.newPassword || !!v.currentPassword, { message: "validation.currentPasswordRequired", path: ["currentPassword"] });
export const forgotPasswordSchema = z.object({ email });
/** Raw one-time token from an email link (32 bytes, base64url). */
const linkToken = z.string().trim().min(1, "account.invalidResetLink").max(200);
export const resetPasswordSchema = z.object({ token: linkToken, password });
export const deleteAccountSchema = z.object({ password: z.string().min(1, "validation.passwordRequired").max(200) });

export const businessSchema = z.object({
  name: z.string().trim().min(1, "validation.businessNameRequired").max(120),
  category: z.string().trim().min(1).max(80),
  phone: text(40),
  address: text(200),
  taxId: text(40),
});
export const memberSchema = z.object({
  name: name.optional(),
  email,
  password: password.optional(),
  role: z.enum(["ADMIN", "EMPLOYEE"]),
});
export const categorySchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired").max(80),
  icon: z.enum(CATEGORY_ICONS).default("receipt"),
  isPurchase: z.boolean().default(false),
  archived: z.boolean().optional(),
});

// ── Contacts / catalog ─────────────────────────────────
export const partySchema = z.object({ name, phone: text(40), email: text(160), document: text(40), note: text(300) });
/** Clients also have an optional credit limit (COP); null = no limit. */
export const clientSchema = partySchema.extend({ creditLimit: cop0.nullable().optional() });

export const productSchema = z.object({
  name,
  description: text(500),
  sku: text(60),
  category: text(60),
  unit: z.enum(UNITS).default("UNIT"),
  trackStock: z.boolean().default(true),
  salePrice: cop0,
  costPrice: cop0,
  stockQty: qty0.default(0),
  lowStockThreshold: qty0.default(0),
  imageId: optId,
  /** Icon shown when there is no photo; null = guessed from the name/category. */
  icon: z.enum(PRODUCT_ICONS).nullable().optional(),
  /** IVA % included in the price (Colombia: 0, 5 or 19). */
  taxRate: z.union([z.literal(0), z.literal(5), z.literal(19)]).default(0),
  favorite: z.boolean().default(false),
});
export const productUpdateSchema = productSchema.omit({ stockQty: true }).partial();
export const stockAdjustSchema = z.object({
  /** Absolute new quantity. */
  quantity: qty0,
  /** What the client believed the stock was (optimistic concurrency). */
  expected: qty0,
  note: text(200),
});

// ── Ledger ─────────────────────────────────────────────
const line = z.object({ productId: id, quantity: qty, unitPrice: cop0 });

export const saleSchema = z
  .object({
    mode: z.enum(["products", "free"]),
    date: dateKey,
    time,
    status: z.enum(["PAID", "CREDIT"]),
    items: z.array(line).max(200).default([]),
    amount: cop.optional().nullable(), // free sale
    discount: cop0.default(0),
    payments: payments.optional(),
    clientId: optId,
    description: text(200),
    notes: text(500),
    quoteId: optId,
    /** Client-generated idempotency key (UUID): retrying the same submit never records it twice. */
    clientRef: z.string().uuid().optional().nullable(),
    /** Credit sales: optional due date for the debt. */
    dueDate: dateKey.optional().nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "products" && v.items.length === 0) ctx.addIssue({ code: "custom", message: "validation.addProduct", path: ["items"] });
    if (v.mode === "free" && !v.amount) ctx.addIssue({ code: "custom", message: "validation.saleAmountRequired", path: ["amount"] });
    if (v.status === "CREDIT" && !v.clientId) ctx.addIssue({ code: "custom", message: "validation.creditNeedsClient", path: ["clientId"] });
    const ids = v.items.map((i) => i.productId);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "validation.duplicateProduct", path: ["items"] });
  });
export type SaleInput = z.infer<typeof saleSchema>;

export const expenseSchema = z
  .object({
    date: dateKey,
    time,
    status: z.enum(["PAID", "CREDIT"]),
    categoryId: id,
    amount: cop,
    method: method.default("CASH"),
    supplierId: optId,
    description: text(200),
    notes: text(500),
    restock: z.array(z.object({ productId: id, quantity: qty })).max(100).default([]),
    /** Also save it as a recurring expense (next occurrence computed from `date`). */
    repeat: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY"]).nullable().optional(),
    clientRef: z.string().uuid().optional().nullable(),
    dueDate: dateKey.optional().nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.status === "CREDIT" && !v.supplierId) ctx.addIssue({ code: "custom", message: "validation.creditNeedsSupplier", path: ["supplierId"] });
    const ids = v.restock.map((i) => i.productId);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "validation.duplicateProduct", path: ["restock"] });
  });
export type ExpenseInput = z.infer<typeof expenseSchema>;

export const debtPaymentSchema = z.object({
  kind: z.enum(["RECEIVABLE", "PAYABLE"]),
  partyId: id,
  /** Pay one specific debt instead of FIFO across all open debts. */
  debtId: optId,
  amount: cop,
  method,
  date: dateKey,
  note: text(300),
  settle: z.boolean().default(false),
});
export type DebtPaymentInput = z.infer<typeof debtPaymentSchema>;

/** undefined = leave unchanged, null = clear. */
const partyRef = z.string().trim().max(64).nullable().optional();
export const transactionUpdateSchema = z.object({
  description: z.string().trim().min(1).max(200).optional(),
  notes: text(500),
  date: dateKey.optional(),
  time,
  amount: cop.optional(),
  method: method.optional(),
  clientId: partyRef,
  supplierId: partyRef,
  categoryId: id.optional(),
});
export type TransactionUpdateInput = z.input<typeof transactionUpdateSchema>;

export const quoteSchema = z.object({
  clientId: optId,
  items: z.array(line).min(1, "validation.addProduct").max(200),
  discount: cop0.default(0),
  notes: text(500),
  validUntil: dateKey.optional().nullable(),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

// ── Recurring expenses / cash closing ──────────────────
export const frequency = z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY"]);
export const recurringSchema = z.object({
  description: z.string().trim().min(1, "validation.describeExpense").max(200),
  amount: cop,
  method: method.default("CASH"),
  categoryId: id,
  supplierId: optId,
  frequency: frequency.default("MONTHLY"),
  nextDate: dateKey,
});
export const recurringUpdateSchema = recurringSchema.partial().extend({ active: z.boolean().optional() });
export type RecurringInput = z.infer<typeof recurringSchema>;

export const cashClosingSchema = z.object({
  date: dateKey,
  openingCash: cop0.default(0),
  countedCash: cop0,
  note: text(300),
});
export type CashClosingInput = z.infer<typeof cashClosingSchema>;
