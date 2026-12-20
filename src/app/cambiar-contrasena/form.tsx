"use client";

import { useState } from "react";
import { logout } from "@/components/shell/business-switcher";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/core";
import { send } from "@/lib/client-api";

export function ChangePasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) return setError("Las contraseñas no coinciden");
    setBusy(true);
    setError(null);
    const r = await send("PATCH", "/api/account", { currentPassword: current, newPassword: next });
    setBusy(false);
    if (r.error) return setError(r.error);
    window.location.href = "/";
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <Field label="Contraseña actual (la que te dieron)">
        <input className={inputClass} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </Field>
      <Field label="Nueva contraseña" hint="Mínimo 8 caracteres.">
        <input className={inputClass} type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required />
      </Field>
      <Field label="Repite la nueva contraseña">
        <input className={inputClass} type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? "Guardando..." : "Guardar y continuar"}
      </Button>
      <button type="button" onClick={logout} className="w-full text-center text-sm font-medium text-muted hover:text-ink">
        Cerrar sesión
      </button>
    </form>
  );
}
