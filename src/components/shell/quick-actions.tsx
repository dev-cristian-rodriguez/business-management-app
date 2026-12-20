"use client";

import { MinusCircle, PlusCircle } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useApp } from "./app-provider";

/** Pill "New sale" / "New expense" buttons that float above the bottom nav. */
export function QuickActions({ date, mobileOnly }: { date?: string; mobileOnly?: boolean }) {
  const { openSaleChooser } = useApp();
  const t = useTranslations("shell.quickActions");
  return (
    <div className={`sticky bottom-[76px] z-20 mt-auto grid grid-cols-2 gap-3 pt-4 md:bottom-4 print:hidden ${mobileOnly ? "md:hidden" : ""}`}>
      <button onClick={() => openSaleChooser()} className="flex h-[52px] items-center justify-center gap-2 rounded-full bg-income text-[17px] font-semibold text-white shadow-float transition hover:brightness-110 active:scale-[0.99]">
        <PlusCircle size={21} /> {t("newSale")}
      </button>
      <Link
        href={`/gastos/nuevo${date ? `?fecha=${date}` : ""}`}
        className="flex h-[52px] items-center justify-center gap-2 rounded-full bg-expense text-[17px] font-semibold text-white shadow-float transition hover:brightness-110 active:scale-[0.99]"
      >
        <MinusCircle size={21} /> {t("newExpense")}
      </Link>
    </div>
  );
}
