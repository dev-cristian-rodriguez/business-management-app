"use client";

import { ChevronRight, MessageCircle, Pencil, Phone, Plus, Search, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { send } from "@/lib/client-api";
import { formatCOP } from "@/lib/format";
import { ContactForm, type ContactData } from "./forms/contact-form";
import { useApp } from "./shell/app-provider";
import { Avatar, Badge, Button, Card, cn, inputClass } from "./ui/core";
import { EmptyState } from "./ui/empty-state";
import { Sheet } from "./ui/sheet";

type Row = { id: string; name: string; phone: string | null; note: string | null; balance: number };

export function ContactList({ kind, rows, total, q }: { kind: "client" | "supplier"; rows: Row[]; total: number; q: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(q);
  const [adding, setAdding] = useState(false);
  const plural = kind === "client" ? "Clientes" : "Proveedores";
  const base = kind === "client" ? "/clientes" : "/proveedores";
  useEffect(() => {
    if (query === q) return;
    const t = setTimeout(() => router.replace(query ? `${pathname}?q=${encodeURIComponent(query)}` : pathname, { scroll: false }), 250);
    return () => clearTimeout(t);
  }, [query, q, pathname, router]);

  return (
    <>
      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
        <input type="search" className={cn(inputClass, "pl-11")} placeholder="Buscar por nombre, celular o nota" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <p className="text-[15px] text-ink-soft">
          {plural} totales <span className="ml-1 font-bold text-ink">{total}</span>
        </p>
        <Button size="sm" variant="brand" onClick={() => setAdding(true)} className="hidden md:inline-flex">
          <UserPlus size={16} /> Agregar {kind === "client" ? "cliente" : "proveedor"}
        </Button>
      </div>
      <Card className="mt-3 overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            title={q ? "Sin resultados" : kind === "client" ? "Aún no tienes clientes" : "Aún no tienes proveedores"}
            message={q ? `No encontramos coincidencias con “${q}”.` : kind === "client" ? "Agrega tus clientes para fiarles y ver su historial." : "Agrega a quienes te venden para controlar tus cuentas por pagar."}
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`${base}/${r.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface/70">
                  <Avatar name={r.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold">{r.name}</p>
                    <p className="truncate text-sm text-muted">{[r.phone, r.note].filter(Boolean).join(" · ") || "Sin datos de contacto"}</p>
                  </div>
                  {r.balance > 0 ? <Badge tone={kind === "client" ? "income" : "expense"}>{kind === "client" ? "Debe" : "Le debes"} {formatCOP(r.balance)}</Badge> : null}
                  <ChevronRight size={18} className="text-subtle" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <div className="sticky bottom-[76px] z-20 mt-auto pt-4 md:hidden">
        <Button variant="brand" size="lg" className="w-full shadow-float" onClick={() => setAdding(true)}>
          <UserPlus size={20} /> Agregar {kind === "client" ? "cliente" : "proveedor"}
        </Button>
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title={kind === "client" ? "Agregar cliente" : "Agregar proveedor"}>
        {adding ? <ContactForm kind={kind} onDone={(c) => (setAdding(false), c && router.push(`${base}/${c.id}`))} /> : null}
      </Sheet>
    </>
  );
}

export function ContactHeaderCard({ kind, contact, canDelete }: { kind: "client" | "supplier"; contact: ContactData & { createdAt: string }; canDelete: boolean }) {
  const router = useRouter();
  const { toast } = useApp();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const phone = contact.phone?.replace(/\D/g, "");
  async function remove() {
    setBusy(true);
    const { error } = await send("DELETE", `/api/${kind === "client" ? "clients" : "suppliers"}/${contact.id}`);
    setBusy(false);
    if (error) return toast(error, "error");
    toast("Contacto eliminado");
    router.push(kind === "client" ? "/clientes" : "/proveedores");
    router.refresh();
  }
  return (
    <Card className="p-5">
      <div className="flex items-center gap-4">
        <Avatar name={contact.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold">{contact.name}</h2>
          <p className="truncate text-sm text-muted">{[contact.document && `Doc. ${contact.document}`, contact.email].filter(Boolean).join(" · ") || (kind === "client" ? "Cliente" : "Proveedor")}</p>
        </div>
        <button onClick={() => setEditing(true)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line hover:bg-surface" aria-label="Editar">
          <Pencil size={17} />
        </button>
      </div>
      {contact.note ? <p className="mt-4 rounded-xl bg-surface px-4 py-3 text-[15px] text-ink-soft">{contact.note}</p> : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {contact.phone ? (
          <>
            <a href={`tel:${contact.phone}`} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line font-semibold hover:bg-surface">
              <Phone size={17} /> Llamar
            </a>
            <a href={`https://wa.me/${phone && phone.length === 10 ? `57${phone}` : phone}`} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line font-semibold text-income hover:bg-income-soft">
              <MessageCircle size={17} /> WhatsApp
            </a>
          </>
        ) : (
          <button onClick={() => setEditing(true)} className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-semibold text-muted hover:bg-surface">
            <Plus size={16} /> Agregar celular
          </button>
        )}
      </div>
      {canDelete ? (
        <button onClick={() => setConfirm(true)} className="mt-3 flex items-center gap-1.5 text-sm font-medium text-expense hover:underline">
          <Trash2 size={14} /> Eliminar contacto
        </button>
      ) : null}
      <Sheet open={editing} onClose={() => setEditing(false)} title="Editar contacto">
        {editing ? <ContactForm kind={kind} contact={contact} onDone={() => setEditing(false)} /> : null}
      </Sheet>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={`¿Eliminar a ${contact.name}?`}>
        <p className="text-[15px] text-muted">Sus transacciones se conservan sin contacto asociado. No se puede eliminar si tiene deudas pendientes.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setConfirm(false)}>
            Cancelar
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={remove}>
            Eliminar
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
