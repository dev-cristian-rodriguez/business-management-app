"use client";

import { Check, ChevronDown, Plus, Search, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { get, send } from "@/lib/client-api";
import { Avatar, Button, cn, Field, inputClass } from "../ui/core";
import { Sheet } from "../ui/sheet";

type Party = { id: string; name: string; phone?: string | null };

/**
 * Client/supplier picker with server-side search (bounded results, so it scales to thousands
 * of contacts) and inline creation. `initial` pre-selects a party without loading the list.
 */
export function PartyPicker({ kind, initial, value, onChange, placeholder }: { kind: "client" | "supplier"; initial?: Party | null; value: string; onChange: (id: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Party[] | null>(null);
  const [selected, setSelected] = useState<Party | null>(initial && initial.id === value ? initial : null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useTranslations("contacts");
  const tc = useTranslations("common");
  const endpoint = kind === "client" ? "/api/clients" : "/api/suppliers";
  const shown = selected && selected.id === value ? selected : null;
  const filtered = results ?? [];

  useEffect(() => {
    if (!open || creating) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      const { data, error } = await get<Party[]>(`${endpoint}?q=${encodeURIComponent(q.trim())}`, ctl.signal);
      if (ctl.signal.aborted) return;
      if (error) setError(error);
      else if (data) {
        setResults(data);
        setError(null);
      }
    }, q ? 200 : 0);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [open, creating, q, endpoint]);

  function pick(p: Party | null) {
    setSelected(p);
    onChange(p?.id ?? "");
    setOpen(false);
  }

  async function create() {
    setBusy(true);
    setError(null);
    const { data, error } = await send<Party>("POST", endpoint, { name, phone: phone || null });
    setBusy(false);
    if (error || !data) return setError(error ?? tc("error"));
    pick(data);
    setCreating(false);
    setName("");
    setPhone("");
    setResults(null);
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(inputClass, "flex items-center gap-3 text-left")}>
        {shown ? <Avatar name={shown.name} size="sm" className="-ml-1" /> : <UserRound size={18} className="text-subtle" />}
        <span className={cn("flex-1 truncate", !shown && "text-subtle")}>{shown?.name ?? placeholder ?? t(`picker.placeholder.${kind}`)}</span>
        <ChevronDown size={20} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={creating ? t(`picker.newTitle.${kind}`) : t(`picker.title.${kind}`)}>
        {creating ? (
          <div className="space-y-4">
            <Field label={tc("name")} required>
              <input autoFocus className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={t(`form.namePlaceholder.${kind}`)} />
            </Field>
            <Field label={tc("phone")}>
              <input className={inputClass} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="300 123 4567" />
            </Field>
            {error ? <p className="text-sm text-expense">{error}</p> : null}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setCreating(false)}>
                {tc("cancel")}
              </Button>
              <Button disabled={busy || !name.trim()} onClick={create}>
                {busy ? tc("saving") : tc("save")}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <div className="relative">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
              <input className={cn(inputClass, "pl-11")} placeholder={t("picker.searchPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <button type="button" onClick={() => setCreating(true)} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-line-strong p-3 font-semibold text-ink hover:bg-surface">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand">
                <Plus size={18} />
              </span>
              {t(`picker.create.${kind}`)}
            </button>
            <ul className="mt-2 max-h-[45dvh] overflow-y-auto">
              {value ? (
                <li>
                  <button type="button" onClick={() => pick(null)} className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-muted hover:bg-surface">
                    {t(`picker.none.${kind}`)}
                  </button>
                </li>
              ) : null}
              {filtered.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => pick(p)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface">
                    <Avatar name={p.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      {p.phone ? <span className="block text-xs text-muted">{p.phone}</span> : null}
                    </span>
                    {p.id === value ? <Check size={18} /> : null}
                  </button>
                </li>
              ))}
              {results === null && !error ? <li className="p-4 text-center text-sm text-muted">{tc("loading")}</li> : null}
              {results !== null && filtered.length === 0 ? <li className="p-4 text-center text-sm text-muted">{q ? tc("noResults") : t(`picker.empty.${kind}`)}</li> : null}
              {error && !creating ? <li className="p-4 text-center text-sm text-expense">{error}</li> : null}
            </ul>
          </div>
        )}
      </Sheet>
    </>
  );
}
