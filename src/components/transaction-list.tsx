import { Coins, HandCoins, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { PAYMENT_METHOD_SHORT } from "@/lib/catalog";
import { formatCOP, formatShortDateTime } from "@/lib/format";
import type { ListTx } from "@/server/queries";
import { cn } from "./ui/core";
import { CategoryIcon } from "./ui/icons";

export function statusOf(t: Pick<ListTx, "type" | "status" | "debt">) {
  if (t.status === "CREDIT") return t.debt?.status === "PAID" ? { label: "Saldada", cls: "text-income" } : { label: "Deuda", cls: "text-warn" };
  return t.type === "INCOME" ? { label: "Pagado", cls: "text-income" } : { label: "Pagada", cls: "text-expense" };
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

export function TransactionList({ items, party = true }: { items: ListTx[]; party?: boolean }) {
  return (
    <ul className="divide-y divide-line/70">
      {items.map((t) => {
        const st = statusOf(t);
        const method = t.status === "CREDIT" ? "Deuda" : t.methods.map((m) => PAYMENT_METHOD_SHORT[m]).join(" + ") || "—";
        const who = party ? (t.client?.name ?? t.supplier?.name) : null;
        return (
          <li key={t.id}>
            <Link href={`/transacciones/${t.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface/70">
              <TxIcon t={t} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15.5px] font-semibold">{t.description}</p>
                <p className="truncate text-[13.5px] text-muted">
                  <span className="font-semibold text-ink-soft">{method}</span> · {formatShortDateTime(t.occurredAt)}
                  {who ? ` · ${who}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={cn("text-[15.5px] font-bold tnum", t.status === "CREDIT" && "text-muted")}>{formatCOP(t.amount)}</p>
                <p className={cn("text-[13px] font-medium", st.cls)}>{st.label}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
