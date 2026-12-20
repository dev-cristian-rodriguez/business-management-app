"use client";

import { ImageIcon } from "lucide-react";
import { ComingSoon } from "../ui/comingSoon";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { BUSINESS_TYPES } from "@/lib/catalog";
import { Button, Card, ErrorText, Field, inputClass } from "../ui/core";
import { useSubmit } from "./useSubmit";

export function BusinessSettings({
  business,
  canEdit,
}: {
  business: {
    name: string;
    category: string;
    phone: string | null;
    address: string | null;
    taxId: string | null;
  };
  canEdit: boolean;
}) {
  const [f, setF] = useState({
    name: business.name,
    category: business.category,
    phone: business.phone ?? "",
    address: business.address ?? "",
    taxId: business.taxId ?? "",
  });
  const { busy, error, run } = useSubmit();
  const t = useTranslations("settings.business");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const set =
    (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Card className="p-5 md:p-6">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          run(
            "PATCH",
            "/api/businesses/current",
            {
              ...f,
              phone: f.phone || null,
              address: f.address || null,
              taxId: f.taxId || null,
            },
            t("updated"),
          );
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-line-strong p-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-subtle">
            <ImageIcon size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {t("logo")} <ComingSoon />
            </p>
            <p className="text-sm text-muted">{t("logoHint")}</p>
          </div>
        </div>
        <fieldset disabled={!canEdit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("name")} required>
              <input
                className={inputClass}
                value={f.name}
                onChange={set("name")}
                maxLength={120}
                required
              />
            </Field>
            <Field label={t("type")}>
              <select
                className={inputClass}
                value={f.category}
                onChange={set("category")}
              >
                {[
                  ...new Set([
                    f.category,
                    ...BUSINESS_TYPES.map((k) => tc(`businessType.${k}`)),
                  ]),
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("phone")}>
              <input
                className={inputClass}
                value={f.phone}
                onChange={set("phone")}
                maxLength={40}
              />
            </Field>
            <Field label={t("taxId")}>
              <input
                className={inputClass}
                value={f.taxId}
                onChange={set("taxId")}
                maxLength={40}
              />
            </Field>
          </div>
          <Field label={t("address")} hint={t("addressHint")}>
            <input
              className={inputClass}
              value={f.address}
              onChange={set("address")}
              maxLength={200}
            />
          </Field>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        {canEdit ? (
          <Button type="submit" disabled={busy}>
            {busy ? tCommon("saving") : tCommon("saveChanges")}
          </Button>
        ) : (
          <p className="text-sm text-muted">{t("readOnly")}</p>
        )}
      </form>
    </Card>
  );
}
