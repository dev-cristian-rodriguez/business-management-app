import { useTranslations } from "next-intl";

export default function Loading() {
  const t = useTranslations("shell");
  return (
    <div className="space-y-3 px-4 pt-6 md:px-0 md:pt-8" aria-busy="true" aria-label={t("loading")}>
      <div className="h-8 w-48 animate-pulse rounded-lg bg-line/80" />
      <div className="h-40 animate-pulse rounded-2xl bg-line/60" />
      <div className="h-16 animate-pulse rounded-2xl bg-line/50" />
      <div className="h-16 animate-pulse rounded-2xl bg-line/50" />
      <div className="h-16 animate-pulse rounded-2xl bg-line/40" />
    </div>
  );
}
