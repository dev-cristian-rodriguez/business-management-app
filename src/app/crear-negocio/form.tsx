"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/core";
import { BUSINESS_TYPES } from "@/lib/catalog";
import { send } from "@/lib/client-api";

export function CreateBusinessForm({ onCreated }: { onCreated?: () => void }) {
  const t = useTranslations("auth");
  const tc = useTranslations("catalog");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await send("POST", "/api/businesses", { name, category });
    setBusy(false);
    if (error) return setError(error);
    onCreated?.();
    window.location.href = "/";
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <Field label={t("fields.businessName")} required>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder={t("createBusiness.namePlaceholder")} />
      </Field>
      <Field label={t("fields.businessType")} required>
        <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)} required>
          <option value="" disabled>
            {t("fields.selectOption")}
          </option>
          {BUSINESS_TYPES.map((k) => (
            <option key={k}>{tc(`businessType.${k}`)}</option>
          ))}
        </select>
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? t("createBusiness.submitting") : t("createBusiness.submit")}
      </Button>
    </form>
  );
}
