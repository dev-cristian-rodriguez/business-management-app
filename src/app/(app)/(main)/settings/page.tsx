import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AccountSettings, BusinessesSettings, BusinessSettings, CategorySettings, TeamSettings } from "@/components/settings";
import { MainHeader } from "@/components/shell/mainHeader";
import { cn } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";
import { RecurringSettings } from "@/components/recurringSettings";
import { getRecurring, getSettings } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings.page");
  return { title: t("metaTitle") };
}

const TABS = [
  { id: "business", key: "business" },
  { id: "team", key: "team" },
  { id: "categories", key: "categories" },
  { id: "recurring", key: "recurring" },
  { id: "account", key: "account" },
  { id: "businesses", key: "businesses" },
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab = TABS.find((t) => t.id === raw)?.id ?? "business";
  const { business, user, role } = await requirePage();
  const t = await getTranslations("settings.page");
  const [s, recurring] = await Promise.all([getSettings(business.id), tab === "recurring" ? getRecurring(business.id) : Promise.resolve([])]);
  return (
    <>
      <MainHeader title={t("title")} />
      <div className="px-4 pt-4 md:px-0">
        <nav className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {TABS.map((tb) => (
            <Link key={tb.id} href={`/settings?tab=${tb.id}`} replace scroll={false} className={cn("h-10 shrink-0 rounded-xl border px-4 text-sm font-semibold leading-10 transition", tab === tb.id ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-muted hover:text-ink")}>
              {t(`tabs.${tb.key}`)}
            </Link>
          ))}
        </nav>
        {tab === "business" ? <BusinessSettings business={business} canEdit={can.manageBusiness(role)} /> : null}
        {tab === "team" ? <TeamSettings members={s.members} meId={user.id} canManage={can.manageTeam(role)} /> : null}
        {tab === "categories" ? <CategorySettings categories={s.categories} canEdit={can.manageCatalog(role)} /> : null}
        {tab === "recurring" ? <RecurringSettings items={recurring} categories={s.categories} canEdit={can.manageCatalog(role)} /> : null}
        {tab === "account" ? <AccountSettings user={user} /> : null}
        {tab === "businesses" ? <BusinessesSettings /> : null}
      </div>
    </>
  );
}
