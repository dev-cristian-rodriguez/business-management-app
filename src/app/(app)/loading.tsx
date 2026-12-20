import { useTranslations } from "next-intl";
import { PageSkeleton } from "@/components/ui/skeleton";

export default function Loading() {
  const t = useTranslations("shell");
  return (
    <div aria-busy="true" aria-label={t("loading")}>
      <PageSkeleton />
    </div>
  );
}
