"use client";

import { ChevronRight, MessageCircle, Pencil, Phone, Plus, Search, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useFmt } from "@/i18n/client";
import { send } from "@/lib/client-api";
import { ContactForm, type ContactData } from "./forms/contact-form";
import { useApp } from "./shell/app-provider";
import { Avatar, Badge, Button, Card, cn, inputClass } from "./ui/core";
import { EmptyState } from "./ui/empty-state";
import { Sheet } from "./ui/sheet";

type Row = { id: string; name: string; phone: string | null; note: string | null; balance: number };

/** Contact list, searched and paged on the server (`?q=`, `?limite=` grows with "See more"). */
export function ContactList({ kind, rows, total, matching, hasMore, limit, q, canSetCredit }: { kind: "client" | "supplier"; rows: Row[]; total: number; matching: number; hasMore: boolean; limit: number; q: string; canSetCredit: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(q);
  const [adding, setAdding] = useState(false);
  const t = useTranslations("contacts");
  const tc = useTranslations("common");
  const fmt = useFmt();
  const base = kind === "client" ? "/clientes" : "/proveedores";
  useEffect(() => {
    if (query === q) return;
    const timer = setTimeout(() => router.replace(query ? `${pathname}?q=${encodeURIComponent(query)}` : pathname, { scroll: false }), 250);
    return () => clearTimeout(timer);
  }, [query, q, pathname, router]);

  return (
    <>
      <div className="relative">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
        <input type="search" className={cn(inputClass, "pl-11")} placeholder={t("list.searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <p className="text-[15px] text-ink-soft">
          {t.rich(`list.total.${kind}`, { total, b: (c) => <span className="ml-1 font-bold text-ink">{c}</span> })}
        </p>
        <Button size="sm" variant="brand" onClick={() => setAdding(true)} className="hidden md:inline-flex">
          <UserPlus size={16} /> {t(`list.add.${kind}`)}
        </Button>
      </div>
      <Card className="mt-3 overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            title={q ? tc("noResults") : t(`list.emptyTitle.${kind}`)}
            message={q ? t("list.noMatches", { q }) : t(`list.emptyMessage.${kind}`)}
          />
        ) : (
          <ul className="divide-y divide-line/70">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`${base}/${r.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface/70">
                  <Avatar name={r.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold">{r.name}</p>
                    <p className="truncate text-sm text-muted">{[r.phone, r.note].filter(Boolean).join(" · ") || t("list.noContactInfo")}</p>
                  </div>
                  {r.balance > 0 ? <Badge tone={kind === "client" ? "income" : "expense"}>{t(`list.balance.${kind}`, { amount: fmt.cop(r.balance) })}</Badge> : null}
                  <ChevronRight size={18} className="text-subtle" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {hasMore ? (
        <div className="mt-3 flex flex-col items-center gap-1">
          <Link href={`${pathname}?${new URLSearchParams({ ...(q ? { q } : {}), limite: String(limit + 50) })}`} scroll={false} replace className="rounded-xl border border-line-strong bg-white px-5 py-2.5 text-sm font-semibold transition hover:bg-surface">
            {t("list.seeMore")}
          </Link>
          <span className="text-xs text-subtle">{t("list.showing", { shown: fmt.group(rows.length), total: fmt.group(matching) })}</span>
        </div>
      ) : null}
      <div className="sticky bottom-[76px] z-20 mt-auto pt-4 md:hidden">
        <Button variant="brand" size="lg" className="w-full shadow-float" onClick={() => setAdding(true)}>
          <UserPlus size={20} /> {t(`list.add.${kind}`)}
        </Button>
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title={t(`list.add.${kind}`)}>
        {adding ? <ContactForm kind={kind} canSetCredit={canSetCredit} onDone={(c) => (setAdding(false), c && router.push(`${base}/${c.id}`))} /> : null}
      </Sheet>
    </>
  );
}

export function ContactHeaderCard({ kind, contact, canDelete, canSetCredit }: { kind: "client" | "supplier"; contact: ContactData & { createdAt: string }; canDelete: boolean; canSetCredit: boolean }) {
  const router = useRouter();
  const { toast } = useApp();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = useTranslations("contacts");
  const tc = useTranslations("common");
  const phone = contact.phone?.replace(/\D/g, "");
  async function remove() {
    setBusy(true);
    const { error } = await send("DELETE", `/api/${kind === "client" ? "clients" : "suppliers"}/${contact.id}`);
    setBusy(false);
    if (error) return toast(error, "error");
    toast(t("header.deleted"));
    router.push(kind === "client" ? "/clientes" : "/proveedores");
    router.refresh();
  }
  return (
    <Card className="p-5">
      <div className="flex items-center gap-4">
        <Avatar name={contact.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-bold">{contact.name}</h2>
          <p className="truncate text-sm text-muted">{[contact.document && t("header.document", { document: contact.document }), contact.email].filter(Boolean).join(" · ") || t(`kind.${kind}`)}</p>
        </div>
        <button onClick={() => setEditing(true)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line hover:bg-surface" aria-label={tc("edit")}>
          <Pencil size={17} />
        </button>
      </div>
      {contact.note ? <p className="mt-4 rounded-xl bg-surface px-4 py-3 text-[15px] text-ink-soft">{contact.note}</p> : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {contact.phone ? (
          <>
            <a href={`tel:${contact.phone}`} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line font-semibold hover:bg-surface">
              <Phone size={17} /> {t("header.call")}
            </a>
            <a href={`https://wa.me/${phone && phone.length === 10 ? `57${phone}` : phone}`} target="_blank" rel="noreferrer" className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line font-semibold text-income hover:bg-income-soft">
              <MessageCircle size={17} /> WhatsApp
            </a>
          </>
        ) : (
          <button onClick={() => setEditing(true)} className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-semibold text-muted hover:bg-surface">
            <Plus size={16} /> {t("header.addPhone")}
          </button>
        )}
      </div>
      {canDelete ? (
        <button onClick={() => setConfirm(true)} className="mt-3 flex items-center gap-1.5 text-sm font-medium text-expense hover:underline">
          <Trash2 size={14} /> {t("header.delete")}
        </button>
      ) : null}
      <Sheet open={editing} onClose={() => setEditing(false)} title={t("header.editTitle")}>
        {editing ? <ContactForm kind={kind} contact={contact} canSetCredit={canSetCredit} onDone={() => setEditing(false)} /> : null}
      </Sheet>
      <Sheet open={confirm} onClose={() => setConfirm(false)} title={t("header.deleteTitle", { name: contact.name })}>
        <p className="text-[15px] text-muted">{t("header.deleteBody")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setConfirm(false)}>
            {tc("cancel")}
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={remove}>
            {tc("delete")}
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
