import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/core";

export default async function NotFound() {
  const t = await getTranslations("shell.notFound");
  return (
    <div className="flex min-h-[60dvh] items-center justify-center">
      <EmptyState title={t("title")} message={t("message")} action={<ButtonLink href="/">{t("goHome")}</ButtonLink>} />
    </div>
  );
}
