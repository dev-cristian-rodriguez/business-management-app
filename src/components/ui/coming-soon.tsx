import { Clock } from "lucide-react";
import { cn } from "./core";

/** Small pill for features that exist in the UI but aren't enabled yet (e.g. waiting for S3). */
export function ComingSoon({ className, label = "Próximamente" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn", className)}>
      <Clock size={11} strokeWidth={2.5} /> {label}
    </span>
  );
}
