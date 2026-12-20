"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn, Field, inputClass } from "../ui/core";

export type ActivityFilterState = { group: string; member: string; from: string; to: string };
const GROUPS = ["", "money", "deletions", "inventory", "team"] as const;

/** Group chips + member and date filters; every change replaces the URL (`?group&member&from&to`). */
export function ActivityFilters({ value, members }: { value: ActivityFilterState; members: { id: string; name: string }[] }) {
  const t = useTranslations("audit");
  const router = useRouter();
  const href = (patch: Partial<ActivityFilterState>) => {
    const q = Object.entries({ ...value, ...patch }).filter(([, v]) => v);
    return q.length ? `/activity?${new URLSearchParams(q).toString()}` : "/activity";
  };
  const go = (patch: Partial<ActivityFilterState>) => router.replace(href(patch), { scroll: false });
  const filtered = Object.values(value).some(Boolean);

  return (
    <div className="mb-4 md:mb-5 md:flex md:flex-wrap md:items-end md:justify-between md:gap-4 md:rounded-2xl md:border md:border-line md:bg-card md:p-4 md:shadow-card">
      <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:gap-1 md:rounded-xl md:bg-surface md:p-1 md:px-1">
        {GROUPS.map((g) => (
          <Link
            key={g || "all"}
            href={href({ group: g })}
            replace
            scroll={false}
            aria-current={value.group === g ? "page" : undefined}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition md:rounded-lg md:px-3",
              value.group === g
                ? "border-inverse bg-inverse text-white md:border-transparent md:bg-card md:text-ink md:shadow-card"
                : "border-line bg-card text-ink-soft hover:border-ink/30 md:border-transparent md:bg-transparent md:text-muted md:hover:text-ink",
            )}
          >
            {t(`group.${g || "all"}`)}
          </Link>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:mt-0 md:grid-cols-[200px_160px_160px_auto] md:items-end">
        <Field label={t("filters.member")} className="col-span-2 md:col-span-1">
          <select className={cn(inputClass, "md:h-10 md:text-sm")} value={value.member} onChange={(e) => go({ member: e.target.value })}>
            <option value="">{t("filters.allMembers")}</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("filters.from")}>
          <input type="date" className={cn(inputClass, "md:h-10 md:text-sm")} value={value.from} max={value.to || undefined} onChange={(e) => go({ from: e.target.value })} />
        </Field>
        <Field label={t("filters.to")}>
          <input type="date" className={cn(inputClass, "md:h-10 md:text-sm")} value={value.to} min={value.from || undefined} onChange={(e) => go({ to: e.target.value })} />
        </Field>
        {filtered ? (
          <Link href="/activity" replace scroll={false} className="col-span-2 py-2 text-center text-sm font-semibold text-info underline underline-offset-4 md:col-span-1 md:py-2.5">
            {t("filters.clear")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
