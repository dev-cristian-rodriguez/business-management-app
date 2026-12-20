"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/core";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("shell.error");
  const db = /database|prisma|connect|P1001/i.test(error.message);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-expense-soft text-expense">
        <AlertTriangle size={26} />
      </span>
      <h1 className="text-xl font-bold">{db ? t("dbTitle") : t("title")}</h1>
      <p className="max-w-sm text-sm text-muted">{db ? t("dbBody") : t("body")}</p>
      <Button onClick={reset}>{t("retry")}</Button>
    </div>
  );
}
