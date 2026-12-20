import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LogoutButton } from "@/components/logoutButton";
import { moreNavFor } from "@/components/shell/nav";
import { MainHeader } from "@/components/shell/mainHeader";
import { Avatar, Card } from "@/components/ui/core";
import { requirePage } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.more");
  return { title: t("metaTitle") };
}

export default async function MorePage() {
  const { user, business, role } = await requirePage();
  const [t, tc] = await Promise.all([
    getTranslations("shell"),
    getTranslations("catalog"),
  ]);
  return (
    <>
      <MainHeader title={t("nav.more")} />
      <div className="px-4 pt-4 md:mx-auto md:w-full md:max-w-3xl md:px-0">
        <Card className="flex items-center gap-4 p-4">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{user.name}</p>
            <p className="truncate text-sm text-muted">{user.email}</p>
            <p className="text-sm text-muted">
              {t("more.roleAt", {
                role: tc(`role.${role}`),
                business: business.name,
              })}
            </p>
          </div>
        </Card>
        <Card className="mt-4 divide-y divide-line overflow-hidden md:grid md:grid-cols-2 md:divide-y-0">
          {moreNavFor(role).map(({ href, key, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-4 px-4 py-4 transition hover:bg-surface/70 md:border-b md:border-line md:odd:border-r"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft">
                <Icon size={21} />
              </span>
              <span className="flex-1">
                <span className="block font-semibold">{t(`nav.${key}`)}</span>
                <span className="block text-sm text-muted">
                  {t(`navDesc.${key}`)}
                </span>
              </span>
              <ChevronRight size={18} className="text-subtle" />
            </Link>
          ))}
        </Card>
        <LogoutButton />
      </div>
    </>
  );
}
