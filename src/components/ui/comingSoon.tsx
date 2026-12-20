import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "./core";

/** Small pill for features that exist in the UI but aren't enabled yet (e.g. waiting for S3). */
export function ComingSoon({ className, label }: { className?: string; label?: string }) {
  const t = useTranslations("common");
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn", className)}>
      <Clock size={11} strokeWidth={2.5} /> {label ?? t("comingSoon")}
    </span>
  );
}
