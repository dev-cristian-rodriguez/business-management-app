import type { Fmt } from "@/lib/format";

/** Minimal translator shape (works for both server `getTranslations` and client `useTranslations`). */
export type Translate = (key: string, values?: Record<string, string | number>) => string;

/** Icon keys mapped to lucide icons in the feed (server → client boundary needs plain strings). */
export type ActivityIcon =
  | "sale" | "expense" | "payment" | "edit" | "delete" | "product" | "productEdit" | "productDelete" | "stock"
  | "quote" | "recurring" | "cash" | "memberAdd" | "memberRole" | "memberRemove" | "business" | "category" | "contactDelete" | "export" | "other";
export type ActivityTone = "income" | "expense" | "neutral" | "info" | "warn";

/** Snapshot kept by `transaction.delete` (see server/ledger/transactions.ts). */
export type DeletedTx = {
  number: number;
  amount: number;
  type: "INCOME" | "EXPENSE";
  origin: "SALE" | "FREE_SALE" | "EXPENSE" | "DEBT_PAYMENT";
  status: "PAID" | "CREDIT";
  description: string | null;
  occurredAt: string;
  notes: string | null;
  party: string | null;
  items: { name: string; quantity: number; unitPrice: number; subtotal: number }[];
  payments: { method: string; amount: number }[];
};

type Data = Record<string, unknown>;
type Change = { from: unknown; to: unknown };

const MONEY = new Set(["amount", "salePrice", "costPrice", "creditLimit"]);
/** Reference fields: their raw values (ids) mean nothing to people, so only the field is named. */
const OPAQUE = new Set(["clientId", "supplierId", "categoryId", "imageId", "icon"]);

const asData = (v: unknown): Data => (v && typeof v === "object" && !Array.isArray(v) ? (v as Data) : {});
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const numOf = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);

export const txKind = (d: { type?: unknown; origin?: unknown }) => (d.origin === "DEBT_PAYMENT" ? "payment" : d.type === "EXPENSE" ? "expense" : d.type === "INCOME" ? "sale" : "other");

/** Human value of one changed field (money, dates, enums, booleans, short text). */
function valueOf(field: string, v: unknown, t: Translate, tc: Translate, fmt: Fmt): string {
  if (v === null || v === undefined || v === "") return t("empty_value");
  if (typeof v === "boolean") return t(v ? "yes" : "no");
  if (MONEY.has(field)) return fmt.cop(numOf(v));
  if (field === "occurredAt") return fmt.date(str(v));
  if (field === "method") return tc(`method.${str(v)}`);
  if (field === "unit") return tc(`unit.${str(v)}`);
  if (field === "role") return tc(`role.${str(v)}`);
  if (field === "taxRate") return `${numOf(v)}%`;
  if (field === "lowStockThreshold") return fmt.qty(numOf(v));
  const s = str(v);
  return s.length > 40 ? `“${s.slice(0, 39)}…”` : `“${s}”`;
}

/** Fields with a label in messages `audit.field.*`; anything else shows its raw name. */
const LABELED = new Set([
  "amount", "description", "occurredAt", "notes", "clientId", "supplierId", "categoryId", "method", "name", "salePrice", "costPrice", "sku", "category", "unit",
  "trackStock", "lowStockThreshold", "imageId", "taxRate", "favorite", "phone", "address", "taxId", "icon", "isPurchase", "archived", "role",
]);
const fieldLabel = (field: string, t: Translate) => (LABELED.has(field) ? t(`field.${field}`) : field);

function describeChanges(subject: string, changes: unknown, t: Translate, tc: Translate, fmt: Fmt) {
  const entries = Object.entries(asData(changes)) as [string, Change][];
  if (entries.length === 1 && !OPAQUE.has(entries[0][0])) {
    const [field, c] = entries[0];
    return t("desc.updateOne", { field: fieldLabel(field, t), subject, from: valueOf(field, c?.from, t, tc, fmt), to: valueOf(field, c?.to, t, tc, fmt) });
  }
  return t("desc.updateMany", { fields: entries.map(([f]) => fieldLabel(f, t)).join(", "), subject });
}

/**
 * One-line, localized description of an audit entry built from its `data` snapshot,
 * plus an icon and tone for the feed. Unknown/legacy shapes degrade to a generic line.
 */
export function describeEntry(action: string, raw: unknown, t: Translate, tc: Translate, fmt: Fmt): { text: string; icon: ActivityIcon; tone: ActivityTone } {
  const d = asData(raw);
  const number = numOf(d.number);
  const amount = fmt.cop(numOf(d.amount));
  const name = str(d.name);
  switch (action) {
    case "sale.create":
      return { text: t(d.status === "CREDIT" ? "desc.saleCreateCredit" : "desc.saleCreate", { number, amount }), icon: "sale", tone: "income" };
    case "expense.create":
      return { text: t("desc.expenseCreate", { number, amount }), icon: "expense", tone: "expense" };
    case "payment.create":
      return { text: t("desc.paymentCreate", { number, amount }), icon: "payment", tone: "income" };
    case "transaction.update":
      return { text: describeChanges(`#${number}`, d.changes, t, tc, fmt), icon: "edit", tone: "info" };
    case "transaction.delete": {
      const kind = txKind(d);
      const party = str(d.party);
      return { text: t(party ? "desc.txDeleteParty" : "desc.txDelete", { kind, number, amount, party }), icon: "delete", tone: "expense" };
    }
    case "product.create":
      return { text: t("desc.productCreate", { name }), icon: "product", tone: "neutral" };
    case "product.update":
      return { text: describeChanges(name, d.changes, t, tc, fmt), icon: "productEdit", tone: "info" };
    case "product.delete":
      return { text: t("desc.productDelete", { name }), icon: "productDelete", tone: "expense" };
    case "stock.adjust":
      return { text: t("desc.stockAdjust", { name, from: fmt.qty(numOf(d.from)), to: fmt.qty(numOf(d.to)) }), icon: "stock", tone: "neutral" };
    case "quote.create":
      return { text: t("desc.quoteCreate", { number, amount }), icon: "quote", tone: "neutral" };
    case "recurring.create":
      return { text: t("desc.recurringCreate", { description: str(d.description), amount }), icon: "recurring", tone: "neutral" };
    case "recurring.update":
      return { text: t(d.active === false ? "desc.recurringPause" : "desc.recurringUpdate", { description: str(d.description) }), icon: "recurring", tone: "neutral" };
    case "recurring.book":
      return { text: t("desc.recurringBook", { description: str(d.description) }), icon: "recurring", tone: "expense" };
    case "recurring.skip":
      return { text: t("desc.recurringSkip", { description: str(d.description), date: d.date ? fmt.dayMonth(str(d.date)) : "" }), icon: "recurring", tone: "neutral" };
    case "cash.close": {
      const diff = numOf(d.difference);
      return { text: t("desc.cashClose", { date: d.date ? fmt.dayMonth(str(d.date)) : "", difference: fmt.cop(diff) }), icon: "cash", tone: diff === 0 ? "income" : "warn" };
    }
    case "member.add":
      return { text: t("desc.memberAdd", { name, role: tc(`role.${str(d.role)}`) }), icon: "memberAdd", tone: "neutral" };
    case "member.role":
      return { text: t("desc.memberRole", { name, from: tc(`role.${str(d.from)}`), to: tc(`role.${str(d.to)}`) }), icon: "memberRole", tone: "info" };
    case "member.remove":
      return { text: t("desc.memberRemove", { name }), icon: "memberRemove", tone: "expense" };
    case "business.update":
      return { text: describeChanges(name, d.changes, t, tc, fmt), icon: "business", tone: "info" };
    case "category.change": {
      if (d.created) return { text: t("desc.categoryCreate", { name }), icon: "category", tone: "neutral" };
      const changes = asData(d.changes);
      const archived = asData(changes.archived);
      if (Object.keys(changes).length === 1 && "to" in archived) return { text: t(archived.to ? "desc.categoryArchive" : "desc.categoryRestore", { name }), icon: "category", tone: "neutral" };
      return { text: describeChanges(name, d.changes, t, tc, fmt), icon: "category", tone: "info" };
    }
    case "client.delete":
      return { text: t("desc.clientDelete", { name }), icon: "contactDelete", tone: "expense" };
    case "supplier.delete":
      return { text: t("desc.supplierDelete", { name }), icon: "contactDelete", tone: "expense" };
    case "debt.update":
      return { text: describeChanges(str(d.description), d.changes, t, tc, fmt), icon: "edit", tone: "info" };
    case "account.export":
      return { text: t("desc.accountExport"), icon: "export", tone: "neutral" };
    default:
      return { text: t("desc.unknown", { action }), icon: "other", tone: "neutral" };
  }
}

/** The delete snapshot, when the entry is a transaction deletion with a usable shape. */
export function deletedTxOf(action: string, raw: unknown): DeletedTx | null {
  if (action !== "transaction.delete") return null;
  const d = asData(raw);
  if (typeof d.number !== "number") return null;
  return {
    number: d.number,
    amount: numOf(d.amount),
    type: d.type === "EXPENSE" ? "EXPENSE" : "INCOME",
    origin: (["SALE", "FREE_SALE", "EXPENSE", "DEBT_PAYMENT"] as const).find((o) => o === d.origin) ?? "SALE",
    status: d.status === "CREDIT" ? "CREDIT" : "PAID",
    description: typeof d.description === "string" ? d.description : null,
    occurredAt: str(d.occurredAt),
    notes: typeof d.notes === "string" ? d.notes : null,
    party: typeof d.party === "string" ? d.party : null,
    items: Array.isArray(d.items) ? d.items.map((i) => { const x = asData(i); return { name: str(x.name), quantity: numOf(x.quantity), unitPrice: numOf(x.unitPrice), subtotal: numOf(x.subtotal) }; }) : [],
    payments: Array.isArray(d.payments) ? d.payments.map((p) => { const x = asData(p); return { method: str(x.method), amount: numOf(x.amount) }; }) : [],
  };
}
