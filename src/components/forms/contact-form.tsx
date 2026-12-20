"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { send } from "@/lib/client-api";
import { useApp } from "../shell/app-provider";
import { Button, ErrorText, Field, inputClass } from "../ui/core";

export type ContactData = { id: string; name: string; phone: string | null; email: string | null; document: string | null; note: string | null };

export function ContactForm({ kind, contact, onDone }: { kind: "client" | "supplier"; contact?: ContactData; onDone: (c?: ContactData) => void }) {
  const router = useRouter();
  const { toast } = useApp();
  const [f, setF] = useState({ name: contact?.name ?? "", phone: contact?.phone ?? "", email: contact?.email ?? "", document: contact?.document ?? "", note: contact?.note ?? "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const base = kind === "client" ? "/api/clients" : "/api/suppliers";
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = { name: f.name, phone: f.phone || null, email: f.email || null, document: f.document || null, note: f.note || null };
    const res = contact ? await send<ContactData>("PATCH", `${base}/${contact.id}`, body) : await send<ContactData>("POST", base, body);
    setBusy(false);
    if (res.error) return setError(res.error);
    toast(contact ? "Cambios guardados" : kind === "client" ? "Cliente creado" : "Proveedor creado");
    router.refresh();
    onDone(res.data);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nombre" required>
        <input className={inputClass} value={f.name} onChange={set("name")} maxLength={120} required placeholder={kind === "client" ? "Ej: María Gómez" : "Ej: Distribuidora Central"} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Celular">
          <input className={inputClass} type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} maxLength={40} placeholder="300 123 4567" />
        </Field>
        <Field label="Documento / NIT">
          <input className={inputClass} value={f.document} onChange={set("document")} maxLength={40} />
        </Field>
      </div>
      <Field label="Correo">
        <input className={inputClass} type="email" value={f.email} onChange={set("email")} maxLength={160} />
      </Field>
      <Field label="Nota">
        <input className={inputClass} value={f.note} onChange={set("note")} maxLength={300} placeholder="Ej: Compra los lunes" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy || !f.name.trim()}>
        {busy ? "Guardando..." : contact ? "Guardar cambios" : "Crear"}
      </Button>
    </form>
  );
}
