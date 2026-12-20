import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContactList } from "@/components/contacts";
import { MainHeader } from "@/components/shell/mainHeader";
import { requirePage } from "@/server/auth";
import { can } from "@/lib/catalog";
import { CONTACTS_PAGE, getContacts, getDebtSummary } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contacts");
  return { title: t("title.client") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; limit?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const limit = Math.min(5000, Math.max(CONTACTS_PAGE, Number(sp.limit) || CONTACTS_PAGE));
  const { business, role } = await requirePage();
  const [{ rows, total, matching, hasMore }, t, debts] = await Promise.all([getContacts(business.id, "client", q, limit), getTranslations("contacts"), getDebtSummary(business.id, "RECEIVABLE", 1)]);
  return (
    <>
      <MainHeader title={t("title.client")} subtitle={t("list.subtitle.client")} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <ContactList kind="client" rows={rows} total={total} matching={matching} hasMore={hasMore} limit={limit} q={q} canSetCredit={can.manageCatalog(role)} owed={debts.total} withDebt={debts.activeParties} />
      </div>
    </>
  );
}
