"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn, Field, inputClass } from "../ui/core";

export type ActivityFilterState = { grupo: string; miembro: string; desde: string; hasta: string };
const GROUPS = ["", "money", "deletions", "inventory", "team"] as const;

/** Group chips + member and date filters; every change replaces the URL (`?grupo&miembro&desde&hasta`). */
export function ActivityFilters({ value, members }: { value: ActivityFilterState; members: { id: string; name: string }[] }) {
  const t = useTranslations("audit");
  const router = useRouter();
  const href = (patch: Partial<ActivityFilterState>) => {
    const q = Object.entries({ ...value, ...patch }).filter(([, v]) => v);
    return q.length ? `/actividad?${new URLSearchParams(q).toString()}` : "/actividad";
  };
  const go = (patch: Partial<ActivityFilterState>) => router.replace(href(patch), { scroll: false });
  const filtered = Object.values(value).some(Boolean);

  return (
    <div className="mb-4">
      <div className="-mx-4 no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {GROUPS.map((g) => (
          <Link
            key={g || "all"}
            href={href({ grupo: g })}
            replace
            scroll={false}
            aria-current={value.grupo === g ? "page" : undefined}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition",
              value.grupo === g ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink/30",
            )}
          >
            {t(`group.${g || "all"}`)}
          </Link>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-[1fr_180px_180px_auto] md:items-end">
        <Field label={t("filters.member")} className="col-span-2 md:col-span-1">
          <select className={inputClass} value={value.miembro} onChange={(e) => go({ miembro: e.target.value })}>
            <option value="">{t("filters.allMembers")}</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("filters.from")}>
          <input type="date" className={inputClass} value={value.desde} max={value.hasta || undefined} onChange={(e) => go({ desde: e.target.value })} />
        </Field>
        <Field label={t("filters.to")}>
          <input type="date" className={inputClass} value={value.hasta} min={value.desde || undefined} onChange={(e) => go({ hasta: e.target.value })} />
        </Field>
        {filtered ? (
          <Link href="/actividad" replace scroll={false} className="col-span-2 py-2 text-center text-sm font-semibold text-info underline underline-offset-4 md:col-span-1">
            {t("filters.clear")}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
