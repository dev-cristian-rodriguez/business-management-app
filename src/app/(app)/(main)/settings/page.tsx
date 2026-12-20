import {
  Building2,
  CalendarClock,
  CircleUserRound,
  Store,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { RecurringSettings } from "@/components/recurringSettings";
import {
  AccountSettings,
  BusinessesSettings,
  BusinessSettings,
  CategorySettings,
  TeamSettings,
} from "@/components/settings";
import { MainHeader } from "@/components/shell/mainHeader";
import { cn } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";
import { getRecurring, getSettings } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings.page");
  return { title: t("metaTitle") };
}

const TABS: {
  id:
    "business" | "team" | "categories" | "recurring" | "account" | "businesses";
  icon: LucideIcon;
}[] = [
  { id: "business", icon: Store },
  { id: "team", icon: Users },
  { id: "categories", icon: Tags },
  { id: "recurring", icon: CalendarClock },
  { id: "account", icon: CircleUserRound },
  { id: "businesses", icon: Building2 },
];

/**
 * Settings. Mobile: horizontal tab pills above the section. Desktop: a sticky vertical sub-nav on
 * the left and the section (title, description, cards) on the right. Both are driven by `?tab=`.
 */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: raw } = await searchParams;
  const tab = TABS.find((t) => t.id === raw)?.id ?? "business";
  const { business, user, role } = await requirePage();
  const t = await getTranslations("settings.page");
  const [s, recurring] = await Promise.all([
    getSettings(business.id),
    tab === "recurring" ? getRecurring(business.id) : Promise.resolve([]),
  ]);
  return (
    <>
      <MainHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="px-4 pt-4 md:grid md:grid-cols-[220px_minmax(0,1fr)] md:items-start md:gap-10 md:px-0 md:pt-1 xl:grid-cols-[240px_minmax(0,1fr)]">
        {/* Mobile tabs */}
        <nav className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:hidden">
          {TABS.map((tb) => (
            <Link
              key={tb.id}
              href={`/settings?tab=${tb.id}`}
              replace
              scroll={false}
              className={cn(
                "h-10 shrink-0 rounded-xl border px-4 text-sm font-semibold leading-10 transition",
                tab === tb.id
                  ? "border-inverse bg-inverse text-white"
                  : "border-line-strong bg-card text-muted hover:text-ink",
              )}
            >
              {t(`tabs.${tb.id}`)}
            </Link>
          ))}
        </nav>
        {/* Desktop sub-nav */}
        <aside className="sticky top-24 hidden md:block">
          <nav aria-label={t("navLabel")} className="flex flex-col gap-0.5">
            {TABS.map(({ id, icon: Icon }) => {
              const active = tab === id;
              return (
                <Link
                  key={id}
                  href={`/settings?tab=${id}`}
                  replace
                  scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition",
                    active
                      ? "bg-card text-ink shadow-card"
                      : "text-muted hover:bg-card/70 hover:text-ink",
                  )}
                >
                  {active ? (
                    <span
                      className="absolute -left-2 top-2 h-6 w-1 rounded-r-full bg-brand"
                      aria-hidden
                    />
                  ) : null}
                  <Icon
                    size={17}
                    strokeWidth={active ? 2.3 : 1.9}
                    className={
                      active
                        ? "text-ink"
                        : "text-subtle transition group-hover:text-ink"
                    }
                  />
                  <span className="truncate">{t(`tabs.${id}`)}</span>
                </Link>
              );
            })}
          </nav>
        </aside>
        <section className="min-w-0 md:max-w-[760px]">
          <header className="mb-5 hidden md:block">
            <h2 className="text-lg font-semibold tracking-tight">
              {t(`tabs.${tab}`)}
            </h2>
            <p className="mt-0.5 text-sm text-muted">{t(`desc.${tab}`)}</p>
          </header>
          {tab === "business" ? (
            <BusinessSettings
              business={business}
              canEdit={can.manageBusiness(role)}
            />
          ) : null}
          {tab === "team" ? (
            <TeamSettings
              members={s.members}
              meId={user.id}
              canManage={can.manageTeam(role)}
            />
          ) : null}
          {tab === "categories" ? (
            <CategorySettings
              categories={s.categories}
              canEdit={can.manageCatalog(role)}
            />
          ) : null}
          {tab === "recurring" ? (
            <RecurringSettings
              items={recurring}
              categories={s.categories}
              canEdit={can.manageCatalog(role)}
            />
          ) : null}
          {tab === "account" ? <AccountSettings user={user} /> : null}
          {tab === "businesses" ? <BusinessesSettings /> : null}
        </section>
      </div>
    </>
  );
}
