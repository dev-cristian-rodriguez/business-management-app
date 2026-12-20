"use client";

import { ChevronRight, FileText, Banknote, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Sheet } from "../ui/sheet";

export function SaleChooser({ open, opts, onClose }: { open: boolean; opts: { clientId?: string; debt?: boolean }; onClose: () => void }) {
  const t = useTranslations("shell.saleChooser");
  const qs = new URLSearchParams({ ...(opts.clientId ? { cliente: opts.clientId } : {}), ...(opts.debt ? { deuda: "1" } : {}) }).toString();
  const items = [
    {
      href: `/ventas/nueva?tipo=productos${qs ? `&${qs}` : ""}`,
      title: t("products.title"),
      body: t("products.body"),
      icon: <ShoppingBasket size={30} className="text-amber-700" />,
      bg: "bg-brand-soft",
    },
    {
      href: `/ventas/nueva?tipo=libre${qs ? `&${qs}` : ""}`,
      title: t("free.title"),
      body: t("free.body"),
      icon: <Banknote size={30} className="text-income" />,
      bg: "bg-income-soft",
    },
    {
      href: `/cotizaciones/nueva${opts.clientId ? `?cliente=${opts.clientId}` : ""}`,
      title: t("quotes.title"),
      body: t("quotes.body"),
      icon: <FileText size={28} className="text-info" />,
      bg: "bg-info-soft",
    },
  ];
  return (
    <Sheet open={open} onClose={onClose} title={t("title")} subtitle={t("subtitle")}>
      <ul className="space-y-3 pt-2">
        {items.map((it) => (
          <li key={it.href}>
            <Link href={it.href} onClick={onClose} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-3 transition hover:border-ink/30 hover:shadow-card">
              <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl ${it.bg}`}>{it.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{it.title}</span>
                <span className="mt-0.5 block text-sm leading-snug text-muted">{it.body}</span>
              </span>
              <ChevronRight size={20} className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
