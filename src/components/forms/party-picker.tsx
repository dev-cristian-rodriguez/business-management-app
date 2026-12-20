"use client";

import { Check, ChevronDown, Plus, Search, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { send } from "@/lib/client-api";
import { Avatar, Button, cn, Field, inputClass } from "../ui/core";
import { Sheet } from "../ui/sheet";

type Party = { id: string; name: string; phone?: string | null };

/** Searchable client/supplier picker with inline creation. */
export function PartyPicker({ kind, parties, value, onChange, placeholder }: { kind: "client" | "supplier"; parties: Party[]; value: string; onChange: (id: string) => void; placeholder?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [extra, setExtra] = useState<Party[]>([]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noun = kind === "client" ? "cliente" : "proveedor";
  const all = useMemo(() => [...parties, ...extra.filter((e) => !parties.some((p) => p.id === e.id))], [parties, extra]);
  const selected = all.find((p) => p.id === value);
  const filtered = all.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.phone?.includes(q));

  async function create() {
    setBusy(true);
    setError(null);
    const { data, error } = await send<Party>("POST", kind === "client" ? "/api/clients" : "/api/suppliers", { name, phone: phone || null });
    setBusy(false);
    if (error || !data) return setError(error ?? "Error");
    setExtra((x) => [...x, data]);
    onChange(data.id);
    setCreating(false);
    setOpen(false);
    setName("");
    setPhone("");
    router.refresh();
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(inputClass, "flex items-center gap-3 text-left")}>
        {selected ? <Avatar name={selected.name} size="sm" className="-ml-1" /> : <UserRound size={18} className="text-subtle" />}
        <span className={cn("flex-1 truncate", !selected && "text-subtle")}>{selected?.name ?? placeholder ?? `Selecciona un ${noun}`}</span>
        <ChevronDown size={20} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={creating ? `Nuevo ${noun}` : kind === "client" ? "Selecciona un cliente" : "Escoge tu proveedor"}>
        {creating ? (
          <div className="space-y-4">
            <Field label="Nombre" required>
              <input autoFocus className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "client" ? "Ej: María Gómez" : "Ej: Distribuidora Central"} />
            </Field>
            <Field label="Celular">
              <input className={inputClass} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="300 123 4567" />
            </Field>
            {error ? <p className="text-sm text-expense">{error}</p> : null}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setCreating(false)}>
                Cancelar
              </Button>
              <Button disabled={busy || !name.trim()} onClick={create}>
                {busy ? "Guardando..." : "Guardar"}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <div className="relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
              <input className={cn(inputClass, "pl-11")} placeholder="Buscar por nombre o celular" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <button type="button" onClick={() => setCreating(true)} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-line-strong p-3 font-semibold text-ink hover:bg-surface">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand">
                <Plus size={18} />
              </span>
              Crear {noun}
            </button>
            <ul className="mt-2 max-h-[45dvh] overflow-y-auto">
              {value ? (
                <li>
                  <button type="button" onClick={() => (onChange(""), setOpen(false))} className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-muted hover:bg-surface">
                    Sin {noun}
                  </button>
                </li>
              ) : null}
              {filtered.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => (onChange(p.id), setOpen(false))} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface">
                    <Avatar name={p.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      {p.phone ? <span className="block text-xs text-muted">{p.phone}</span> : null}
                    </span>
                    {p.id === value ? <Check size={18} /> : null}
                  </button>
                </li>
              ))}
              {filtered.length === 0 ? <li className="p-4 text-center text-sm text-muted">Sin resultados</li> : null}
            </ul>
          </div>
        )}
      </Sheet>
    </>
  );
}
