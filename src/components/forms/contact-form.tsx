"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { send } from "@/lib/client-api";
import { useApp } from "../shell/app-provider";
import { Button, ErrorText, Field, inputClass } from "../ui/core";
import { MoneyInput } from "../ui/inputs";

/** `creditLimit` only exists for clients (null = no limit). */
export type ContactData = { id: string; name: string; phone: string | null; email: string | null; document: string | null; note: string | null; creditLimit?: number | null };

/** `canSetCredit`: owners/admins may set a client's credit limit (the API enforces it too). */
export function ContactForm({ kind, contact, onDone, canSetCredit = false }: { kind: "client" | "supplier"; contact?: ContactData; onDone: (c?: ContactData) => void; canSetCredit?: boolean }) {
  const router = useRouter();
  const { toast } = useApp();
  const t = useTranslations("contacts");
  const tc = useTranslations("common");
  const [f, setF] = useState({ name: contact?.name ?? "", phone: contact?.phone ?? "", email: contact?.email ?? "", document: contact?.document ?? "", note: contact?.note ?? "" });
  const [creditLimit, setCreditLimit] = useState<number | null>(contact?.creditLimit ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = kind === "client" ? "/api/clients" : "/api/suppliers";
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const withCredit = kind === "client" && canSetCredit;
    const body = { name: f.name, phone: f.phone || null, email: f.email || null, document: f.document || null, note: f.note || null, ...(withCredit ? { creditLimit } : {}) };
    const res = contact ? await send<ContactData>("PATCH", `${base}/${contact.id}`, body) : await send<ContactData>("POST", base, body);
    setBusy(false);
    if (res.error) return setError(res.error);
    toast(contact ? t("form.saved") : t(`form.created.${kind}`));
    router.refresh();
    onDone(res.data);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={tc("name")} required>
        <input className={inputClass} value={f.name} onChange={set("name")} maxLength={120} required placeholder={t(`form.namePlaceholder.${kind}`)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={tc("phone")}>
          <input className={inputClass} type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} maxLength={40} placeholder="300 123 4567" />
        </Field>
        <Field label={t("form.document")}>
          <input className={inputClass} value={f.document} onChange={set("document")} maxLength={40} />
        </Field>
      </div>
      <Field label={tc("email")}>
        <input className={inputClass} type="email" value={f.email} onChange={set("email")} maxLength={160} />
      </Field>
      <Field label={t("form.note")}>
        <input className={inputClass} value={f.note} onChange={set("note")} maxLength={300} placeholder={t("form.notePlaceholder")} />
      </Field>
      {kind === "client" && canSetCredit ? (
        <Field label={t("form.creditLimit")} hint={t("form.creditLimitHint")}>
          <MoneyInput value={creditLimit} onChange={setCreditLimit} placeholder={t("form.noLimit")} />
        </Field>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy || !f.name.trim()}>
        {busy ? tc("saving") : contact ? tc("saveChanges") : tc("create")}
      </Button>
    </form>
  );
}
