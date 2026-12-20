"use client";

import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/core";
import { BUSINESS_CATEGORIES } from "@/lib/catalog";
import { send } from "@/lib/client-api";

export function RegisterForm() {
  const [f, setF] = useState({ name: "", email: "", password: "", businessName: "", businessCategory: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await send("POST", "/api/auth/register", f);
    if (error) {
      setBusy(false);
      return setError(error);
    }
    window.location.href = "/";
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <Field label="Tu nombre">
        <input className={inputClass} autoComplete="name" value={f.name} onChange={set("name")} required maxLength={120} />
      </Field>
      <Field label="Correo electrónico">
        <input className={inputClass} type="email" autoComplete="email" value={f.email} onChange={set("email")} required />
      </Field>
      <Field label="Contraseña" hint="Mínimo 8 caracteres.">
        <input className={inputClass} type="password" autoComplete="new-password" value={f.password} onChange={set("password")} required minLength={8} />
      </Field>
      <div className="my-2 border-t border-line" />
      <Field label="Nombre del negocio">
        <input className={inputClass} value={f.businessName} onChange={set("businessName")} required maxLength={120} placeholder="Ej: Tienda La Esquina" />
      </Field>
      <Field label="Tipo de negocio">
        <select className={inputClass} value={f.businessCategory} onChange={set("businessCategory")} required>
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
        {busy ? "Creando cuenta..." : "Crear cuenta"}
      </Button>
    </form>
  );
}
