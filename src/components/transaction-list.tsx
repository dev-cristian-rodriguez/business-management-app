import { Coins, HandCoins, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { createFormatter } from "@/lib/format";
import type { ListTx } from "@/server/queries";
import { cn } from "./ui/core";
import { CategoryIcon } from "./ui/icons";

/** Status pill. `key` is a message key: `catalog.txStatus.*`, or `transactions.status.paidExpense`. */
export function statusOf(t: Pick<ListTx, "type" | "status" | "debt">) {
  if (t.status === "CREDIT") return t.debt?.status === "PAID" ? { key: "catalog.txStatus.settled", cls: "text-income" } : { key: "catalog.txStatus.debt", cls: "text-warn" };
  return t.type === "INCOME" ? { key: "catalog.txStatus.paid", cls: "text-income" } : { key: "transactions.status.paidExpense", cls: "text-expense" };
}

export function TxIcon({ t, size = "md" }: { t: Pick<ListTx, "type" | "origin" | "category">; size?: "md" | "lg" }) {
  const income = t.type === "INCOME";
  const s = size === "lg" ? 22 : 19;
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full", size === "lg" ? "h-12 w-12" : "h-11 w-11", income ? "bg-income-soft text-income" : "bg-expense-soft text-expense")} aria-hidden>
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
            <Link href={`/transacciones/${tx.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface/70">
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
