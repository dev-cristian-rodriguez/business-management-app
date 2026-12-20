import { cn } from "../ui/core";
import type { StockStatus } from "./stock";

const CLS: Record<StockStatus, string> = {
  ok: "bg-income-soft text-income",
  low: "bg-warn-soft text-warn",
  out: "bg-expense-soft text-expense",
  service: "bg-info-soft text-info",
};

/** Server-safe stock status pill (label passed in). */
export function StatusPillStatic({ status, label }: { status: StockStatus; label: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", CLS[status])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}
