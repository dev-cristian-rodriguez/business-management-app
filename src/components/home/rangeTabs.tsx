import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/components/ui/core";
import { DASHBOARD_RANGES, type DashboardRange } from "@/server/queries";

/** 7 / 30 / 90 days switch for the desktop dashboard (plain links: works without JS). Desktop only: MainHeader also renders actions in the mobile bar. */
export async function RangeTabs({ value }: { value: DashboardRange }) {
  const t = await getTranslations("home.dashboard");
  return (
    <nav aria-label={t("rangeLabel")} className="hidden rounded-xl md:flex border border-line bg-card p-1 shadow-card">
      {DASHBOARD_RANGES.map((r) => (
        <Link
          key={r}
          href={r === 30 ? "/" : `/?range=${r}`}
          scroll={false}
          aria-current={r === value ? "page" : undefined}
          className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold transition", r === value ? "bg-inverse text-white" : "text-muted hover:bg-surface hover:text-ink")}
        >
          {t("range", { days: r })}
        </Link>
      ))}
    </nav>
  );
}
