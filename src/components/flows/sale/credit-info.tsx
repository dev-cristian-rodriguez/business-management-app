"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useFmt } from "@/i18n/client";
import { get } from "@/lib/client-api";
import type { ClientCredit } from "@/server/queries";
import { cn } from "../../ui/core";

/** "Available credit: $X" for a credit sale to a client with a limit (limit − open receivables). */
export function CreditInfo({ clientId, total }: { clientId: string; total: number }) {
  const t = useTranslations("sales");
  const fmt = useFmt();
  const [credit, setCredit] = useState<{ id: string; data: ClientCredit } | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    get<ClientCredit>(`/api/clients/${clientId}/credit`, ctl.signal).then(({ data }) => {
      if (data && !ctl.signal.aborted) setCredit({ id: clientId, data });
    });
    return () => ctl.abort();
  }, [clientId]);

  const c = credit?.id === clientId ? credit.data : null;
  if (!c || c.creditLimit == null || c.available == null) return null;
  const over = total > c.available;
  return (
    <div className={cn("rounded-2xl border px-4 py-3 text-[15px]", over ? "border-expense/40 bg-expense-soft" : "border-line bg-white")}>
      <p className="font-semibold">{t("credit.available", { amount: fmt.cop(c.available) })}</p>
      <p className="text-sm text-muted">{t("credit.detail", { limit: fmt.cop(c.creditLimit), owed: fmt.cop(c.outstanding) })}</p>
      {over ? <p className="mt-1 text-sm font-medium text-expense">{t("credit.exceeds")}</p> : null}
    </div>
  );
}
