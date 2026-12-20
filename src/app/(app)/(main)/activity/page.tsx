import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ActivityFeed, type ActivityDay } from "@/components/activity/activityFeed";
import { ActivityFilters } from "@/components/activity/activityFilters";
import { deletedTxOf, describeEntry } from "@/components/activity/describe";
import { MainHeader } from "@/components/shell/mainHeader";
import { EmptyState } from "@/components/ui/emptyState";
import { getFmt } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { addDays, isDateKey, keyOf, one, todayKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { AUDIT_PAGE, getAuditActors, getAuditFeed, isAuditGroup } from "@/server/queries/audit";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("audit");
  return { title: t("title") };
}

/** Activity log (owners and admins only): who did what, grouped by day, with filters. */
export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { business, role } = await requirePage();
  if (!can.manageBusiness(role)) notFound();
  const sp = await searchParams;
  const [t, tc, fmt] = await Promise.all([getTranslations("audit"), getTranslations("catalog"), getFmt()]);

  const rawGroup = one(sp.group);
  const group = isAuditGroup(rawGroup) ? rawGroup : undefined;
  const member = one(sp.member) ?? "";
  const from = isDateKey(one(sp.from)) ? (one(sp.from) as string) : "";
  const to = isDateKey(one(sp.to)) ? (one(sp.to) as string) : "";
  const limit = Math.min(1000, Math.max(AUDIT_PAGE, Number(one(sp.limit)) || AUDIT_PAGE));

  const [page, members] = await Promise.all([getAuditFeed(business.id, { group, userId: member || undefined, from: from || undefined, to: to || undefined, limit }), getAuditActors(business.id)]);

  const today = todayKey();
  const yesterday = addDays(today, -1);
  const dayLabel = (key: string) =>
    key === today ? t("today") : key === yesterday ? t("yesterday") : `${fmt.weekday(key)} ${key.slice(0, 4) === today.slice(0, 4) ? fmt.dayMonthLong(key) : fmt.date(key)}`;

  const days: ActivityDay[] = [];
  for (const e of page.items) {
    const key = keyOf(e.createdAt);
    let day = days.at(-1);
    if (!day || day.key !== key) days.push((day = { key, label: dayLabel(key), rows: [] }));
    const { text, icon, tone } = describeEntry(e.action, e.data, t, tc, fmt);
    day.rows.push({ id: e.id, icon, tone, text, who: e.user?.name ?? t("someone"), time: fmt.time(e.createdAt), when: fmt.shortDateTime(e.createdAt), deleted: deletedTxOf(e.action, e.data) });
  }

  const filters = { group: group ?? "", member, from, to };
  const filtered = Object.values(filters).some(Boolean);
  const more = new URLSearchParams({ ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), limit: String(limit + AUDIT_PAGE) });

  return (
    <>
      <MainHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <p className="mb-4 text-[15px] text-muted md:hidden">{t("subtitle")}</p>
        <ActivityFilters value={filters} members={members} />
        {days.length ? (
          <>
            <ActivityFeed days={days} />
            {page.hasMore ? (
              <div className="mt-4 flex flex-col items-center gap-1 pb-4">
                <Link
                  href={`/activity?${more.toString()}`}
                  replace
                  scroll={false}
                  className="rounded-xl border border-line-strong bg-card px-5 py-2.5 text-sm font-semibold transition hover:bg-surface"
                >
                  {t("loadMore")}
                </Link>
                <span className="text-xs text-subtle">{t("showing", { shown: fmt.group(page.items.length) })}</span>
              </div>
            ) : null}
          </>
        ) : (
          <div className="md:rounded-2xl md:border md:border-line md:bg-card md:shadow-card">
            <EmptyState title={t(filtered ? "empty.filteredTitle" : "empty.title")} message={t(filtered ? "empty.filteredMessage" : "empty.message")} />
          </div>
        )}
      </div>
    </>
  );
}
