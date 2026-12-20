import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContactList } from "@/components/contacts";
import { MainHeader } from "@/components/shell/main-header";
import { requirePage } from "@/server/auth";
import { can } from "@/lib/catalog";
import { CONTACTS_PAGE, getContacts } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contacts");
  return { title: t("title.client") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; limite?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const limit = Math.min(5000, Math.max(CONTACTS_PAGE, Number(sp.limite) || CONTACTS_PAGE));
  const { business, role } = await requirePage();
  const [{ rows, total, matching, hasMore }, t] = await Promise.all([getContacts(business.id, "client", q, limit), getTranslations("contacts")]);
  return (
    <>
      <MainHeader title={t("title.client")} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <ContactList kind="client" rows={rows} total={total} matching={matching} hasMore={hasMore} limit={limit} q={q} canSetCredit={can.manageCatalog(role)} />
      </div>
    </>
  );
}
