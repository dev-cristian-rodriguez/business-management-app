"use client";

import { Archive, ArchiveRestore, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CATEGORY_ICONS } from "@/lib/catalog";
import { Button, Card, cn, ErrorText, Field, inputClass } from "../ui/core";
import { CategoryIcon } from "../ui/icons";
import { Toggle } from "../ui/inputs";
import { Sheet } from "../ui/sheet";
import { useSubmit } from "./useSubmit";

type Cat = { id: string; name: string; icon: string; isPurchase: boolean; archived: boolean; _count: { transactions: number } };
export function CategorySettings({ categories, canEdit }: { categories: Cat[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<Cat | "new" | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("receipt");
  const [isPurchase, setIsPurchase] = useState(false);
  const { busy, error, run } = useSubmit();
  const t = useTranslations("settings.categories");
  const tCommon = useTranslations("common");
  function open(c: Cat | "new") {
    setEditing(c);
    setName(c === "new" ? "" : c.name);
    setIcon(c === "new" ? "receipt" : c.icon);
    setIsPurchase(c === "new" ? false : c.isPurchase);
  }
  return (
    <>
      <Card className="divide-y divide-line overflow-hidden">
        {categories.map((c) => (
          <div key={c.id} className={cn("flex items-center gap-3 px-4 py-3", c.archived && "opacity-50")}>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-expense-soft text-expense">
              <CategoryIcon icon={c.icon} />
            </span>
            <button disabled={!canEdit} onClick={() => open(c)} className="min-w-0 flex-1 text-left">
              <p className="truncate font-medium">{c.name}</p>
              <p className="text-xs text-muted">
                {[t("count", { count: c._count.transactions }), c.isPurchase && t("addsToInventory"), c.archived && t("archived")].filter(Boolean).join(" · ")}
              </p>
            </button>
            {canEdit ? (
              <button onClick={() => run("PATCH", `/api/categories/${c.id}`, { archived: !c.archived }, c.archived ? t("restoredToast") : t("archivedToast"))} className="rounded-lg p-2 text-muted hover:bg-surface" aria-label={c.archived ? t("restore") : t("archive")} title={c.archived ? t("restore") : t("archive")}>
                {c.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
              </button>
            ) : null}
          </div>
        ))}
      </Card>
      {canEdit ? (
        <Button className="mt-4" onClick={() => open("new")}>
          <Plus size={18} /> {t("new")}
        </Button>
      ) : null}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? t("new") : t("edit")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = editing === "new" ? await run("POST", "/api/categories", { name, icon, isPurchase }, t("created")) : editing && (await run("PATCH", `/api/categories/${editing.id}`, { name, icon, isPurchase }, t("updated")));
            if (ok) setEditing(null);
          }}
        >
          <Field label={tCommon("name")} required>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </Field>
          <Field label={t("icon")}>
            <div className="grid grid-cols-5 gap-2">
              {CATEGORY_ICONS.map((i) => (
                <button key={i} type="button" onClick={() => setIcon(i)} className={cn("flex h-12 items-center justify-center rounded-xl border-2 transition", icon === i ? "border-ink bg-brand-soft" : "border-line hover:border-line-strong")} aria-label={i}>
                  <CategoryIcon icon={i} size={20} />
                </button>
              ))}
            </div>
          </Field>
          <Toggle checked={isPurchase} onChange={setIsPurchase} label={t("purchase")} description={t("purchaseHint")} />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !name.trim()}>
            {busy ? tCommon("saving") : tCommon("save")}
          </Button>
        </form>
      </Sheet>
    </>
  );
}
