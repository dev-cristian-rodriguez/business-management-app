"use client";

import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/core";
import { BUSINESS_CATEGORIES } from "@/lib/catalog";
import { send } from "@/lib/client-api";

export function CreateBusinessForm({ onCreated }: { onCreated?: () => void }) {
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
      <Field label="Nombre del negocio" required>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder="Ej: Carnes El Corral" />
      </Field>
      <Field label="Tipo de negocio" required>
        <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)} required>
          <option value="" disabled>
            Selecciona una opción
          </option>
          {BUSINESS_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? "Creando..." : "Crear negocio"}
      </Button>
    </form>
  );
}
