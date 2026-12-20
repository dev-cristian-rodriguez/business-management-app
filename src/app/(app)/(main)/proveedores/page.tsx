import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContactList } from "@/components/contacts";
import { MainHeader } from "@/components/shell/main-header";
import { requirePage } from "@/server/auth";
import { getContacts } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("contacts");
  return { title: t("title.supplier") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const { business } = await requirePage();
  const [{ rows, total }, t] = await Promise.all([getContacts(business.id, "supplier", q), getTranslations("contacts")]);
  return (
    <>
      <MainHeader title={t("title.supplier")} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <ContactList kind="supplier" rows={rows} total={total} q={q} />
      </div>
    </>
  );
}
