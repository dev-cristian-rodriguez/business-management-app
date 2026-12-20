import { FileDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { FEATURES } from "@/lib/features";
import { buttonClass, cn } from "./ui/core";
import { ComingSoon } from "./ui/coming-soon";

/** "Download PDF": live link when the `pdf` feature is on, otherwise a disabled "coming soon" button. */
export function PdfButton({ href, size = "lg", className }: { href: string; size?: "md" | "lg"; className?: string }) {
  const t = useTranslations("shell.pdf");
  if (FEATURES.pdf) {
    return (
      <a href={href} className={cn(buttonClass("outline", size), className)}>
        <FileDown size={18} /> PDF
      </a>
    );
  }
  return (
    <button type="button" disabled aria-disabled title={t("unavailable")} className={cn(buttonClass("outline", size), "relative cursor-not-allowed opacity-70", className)}>
      <FileDown size={18} /> PDF
      <ComingSoon className="absolute -right-1 -top-2 shadow-sm" />
    </button>
  );
}
