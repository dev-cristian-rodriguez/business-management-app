import { Coins, HandCoins, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { createFormatter } from "@/lib/format";
import type { ListTx } from "@/server/queries";
import { cn } from "./ui/core";
import { CategoryIcon } from "./ui/icons";
import { Table, Td, Th, THead, Tr } from "./ui/table";

/** Status pill. `key` is a message key: `catalog.txStatus.*`, or `transactions.status.paidExpense`. */
export function statusOf(t: Pick<ListTx, "type" | "status" | "debt">) {
  if (t.status === "CREDIT") return t.debt?.status === "PAID" ? { key: "catalog.txStatus.settled", cls: "text-income" } : { key: "catalog.txStatus.debt", cls: "text-warn" };
  return t.type === "INCOME" ? { key: "catalog.txStatus.paid", cls: "text-income" } : { key: "transactions.status.paidExpense", cls: "text-expense" };
}

export function TxIcon({ t, size = "md" }: { t: Pick<ListTx, "type" | "origin" | "category">; size?: "sm" | "md" | "lg" }) {
  const income = t.type === "INCOME";
  const s = size === "lg" ? 22 : size === "sm" ? 16 : 19;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full", size === "lg" ? "h-12 w-12" : size === "sm" ? "h-9 w-9" : "h-11 w-11", income ? "bg-income-soft text-income" : "bg-expense-soft text-expense")} aria-hidden>
      {t.origin === "DEBT_PAYMENT" ? <HandCoins size={s} /> : t.origin === "SALE" ? <ShoppingBag size={s} /> : t.category ? <CategoryIcon icon={t.category.icon} size={s} /> : <Coins size={s} />}
    </span>
  );
}

/** Shared by server and client components, so it uses next-intl hooks that work in both. */
export function TransactionList({ items, party = true }: { items: ListTx[]; party?: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const fmt = createFormatter(isLocale(locale) ? locale : DEFAULT_LOCALE);
  return (
    <ul className="divide-y divide-line/70">
      {items.map((tx) => {
        const st = statusOf(tx);
        const method = tx.status === "CREDIT" ? t("catalog.txStatus.debt") : tx.methods.map((m) => t(`catalog.methodShort.${m}`)).join(" + ") || "—";
        const who = party ? (tx.client?.name ?? tx.supplier?.name) : null;
        return (
          <li key={tx.id}>
            <Link href={`/transactions/${tx.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface/70">
              <TxIcon t={tx} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15.5px] font-semibold">{tx.description}</p>
                <p className="truncate text-[13.5px] text-muted">
                  <span className="font-semibold text-ink-soft">{method}</span> · {fmt.shortDateTime(tx.occurredAt)}
                  {who ? ` · ${who}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={cn("text-[15.5px] font-bold tnum", tx.status === "CREDIT" && "text-muted")}>{fmt.cop(tx.amount)}</p>
                <p className={cn("text-[13px] font-medium", st.cls)}>{t(st.key)}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Desktop table of transactions: what, who, method, date, status and amount. */
export function TransactionTable({ items, party = true }: { items: ListTx[]; party?: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const fmt = createFormatter(isLocale(locale) ? locale : DEFAULT_LOCALE);
  return (
    <Table>
      <THead>
        <Th>{t("catalog.table.concept")}</Th>
        {party ? <Th>{t("catalog.table.contact")}</Th> : null}
        <Th>{t("catalog.table.method")}</Th>
        <Th>{t("catalog.table.date")}</Th>
        <Th>{t("catalog.table.status")}</Th>
        <Th align="right">{t("catalog.table.amount")}</Th>
      </THead>
      <tbody>
        {items.map((tx) => {
          const st = statusOf(tx);
          const method = tx.status === "CREDIT" ? "—" : tx.methods.map((m) => t(`catalog.methodShort.${m}`)).join(" + ") || "—";
          const who = tx.client?.name ?? tx.supplier?.name;
          return (
            <Tr key={tx.id} href={`/transactions/${tx.id}`} label={tx.description}>
              <Td>
                <div className="flex min-w-0 items-center gap-3">
                  <TxIcon t={tx} size="sm" />
                  <div className="min-w-0">
                    <p className="max-w-[340px] truncate font-semibold">{tx.description}</p>
                    <p className="text-xs text-muted tnum">#{tx.number}</p>
                  </div>
                </div>
              </Td>
              {party ? <Td className="max-w-[200px] truncate text-muted">{who ?? "—"}</Td> : null}
              <Td className="whitespace-nowrap text-muted">{method}</Td>
              <Td className="whitespace-nowrap text-muted tnum">{fmt.shortDateTime(tx.occurredAt)}</Td>
              <Td>
                <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium", tx.type === "EXPENSE" && tx.status !== "CREDIT" ? "text-muted" : st.cls)}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {t(st.key)}
                </span>
              </Td>
              <Td align="right" className={cn("whitespace-nowrap font-semibold tnum", tx.type === "INCOME" ? "text-income" : "text-ink", tx.status === "CREDIT" && "text-muted")}>
                {tx.type === "EXPENSE" ? "−" : ""}
                {fmt.cop(tx.amount)}
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}

/** Card list on mobile, table from `md` up. */
export function ResponsiveTransactions({ items, party = true }: { items: ListTx[]; party?: boolean }) {
  return (
    <>
      <div className="md:hidden">
        <TransactionList items={items} party={party} />
      </div>
      <div className="hidden md:block">
        <TransactionTable items={items} party={party} />
      </div>
    </>
  );
}
