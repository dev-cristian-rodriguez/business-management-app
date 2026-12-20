"use client";

import { ChevronRight, CircleCheck, HandCoins, MessageCircle, Pencil, Phone, Plus, Search, Trash2, Truck, UserPlus, Users, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useFmt } from "@/i18n/client";
import { send } from "@/lib/clientApi";
import { ContactForm, type ContactData } from "./forms/contactForm";
import { useApp } from "./shell/appProvider";
import { Avatar, Badge, Button, Card, cn, inputClass } from "./ui/core";
import { EmptyState } from "./ui/emptyState";
import { Sheet } from "./ui/sheet";
import { StatCard } from "./ui/stat";
import { CellAction, Table, TableCard, Td, Th, THead, Tr } from "./ui/table";

type Row = {
  id: string;
  name: string;
  phone: string | null;
  note: string | null;
  balance: number;
};

/** wa.me number: Colombian 10-digit mobiles get the 57 prefix. */
const waNumber = (phone: string | null) => {
  const d = phone?.replace(/\D/g, "") ?? "";
  return d.length === 10 ? `57${d}` : d;
};

/**
 * Contact list, searched and paged on the server (`?q=`, `?limit=` grows with "See more").
 * Mobile: card list with a sticky add button. Desktop: KPI cards, a toolbar and a table.
 */
export function ContactList({
  kind,
  rows,
  total,
  matching,
  hasMore,
  limit,
  q,
  canSetCredit,
  owed = 0,
  withDebt = 0,
}: {
  kind: "client" | "supplier";
  rows: Row[];
  total: number;
  matching: number;
  hasMore: boolean;
  limit: number;
  q: string;
  canSetCredit: boolean;
  /** Outstanding balance over all contacts of this kind, and how many of them have one. */
  owed?: number;
  withDebt?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState(q);
  const params = useSearchParams();
  // "+ New → Customer/Supplier" opens the form straight away (?new=1).
  const [adding, setAdding] = useState(() => params.get("new") === "1");
  const t = useTranslations("contacts");
  const tc = useTranslations("common");
  const fmt = useFmt();
  const base = kind === "client" ? "/clients" : "/suppliers";
  const client = kind === "client";
  useEffect(() => {
    if (query === q) return;
    const timer = setTimeout(() => router.replace(query ? `${pathname}?q=${encodeURIComponent(query)}` : pathname, { scroll: false }), 250);
    return () => clearTimeout(timer);
  }, [query, q, pathname, router]);

  const empty = (
    <EmptyState
      title={q ? tc("noResults") : t(`list.emptyTitle.${kind}`)}
      message={q ? t("list.noMatches", { q }) : t(`list.emptyMessage.${kind}`)}
      action={
        q ? undefined : (
          <div className="hidden md:block">
            <Button size="sm" variant="brand" onClick={() => setAdding(true)}>
              <UserPlus size={16} /> {t(`list.add.${kind}`)}
            </Button>
          </div>
        )
      }
    />
  );
  const pageBalance = rows.reduce((s, r) => s + r.balance, 0);
  const seeMoreHref = `${pathname}?${new URLSearchParams({ ...(q ? { q } : {}), limit: String(limit + 50) })}`;

  return (
    <>
      <div className="hidden gap-4 md:mb-5 md:grid md:grid-cols-3">
        <StatCard label={t(`title.${kind}`)} value={fmt.group(total)} icon={client ? Users : Truck} tone="info" />
        <StatCard
          label={t(`detail.balance.${kind}`)}
          value={fmt.cop(owed)}
          icon={client ? HandCoins : Wallet}
          tone={client ? "income" : "expense"}
          valueClass={owed > 0 ? (client ? "text-income" : "text-expense") : undefined}
          hint={t("list.kpi.withDebt", { count: withDebt })}
        />
        <StatCard label={t("list.kpi.upToDate")} value={fmt.group(Math.max(0, total - withDebt))} icon={CircleCheck} tone="neutral" />
      </div>

      <div className="md:flex md:items-center md:gap-3">
        <div className="relative md:max-w-md md:flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input type="search" className={cn(inputClass, "pl-11 md:h-10 md:text-sm")} placeholder={t("list.searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="hidden md:ml-auto md:block">
          <Button size="sm" variant="brand" onClick={() => setAdding(true)} className="h-10">
            <UserPlus size={16} /> {t(`list.add.${kind}`)}
          </Button>
        </div>
      </div>

      {/* Mobile */}
      <div className="flex flex-1 flex-col md:hidden">
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[15px] text-ink-soft">
            {t.rich(`list.total.${kind}`, {
              total,
              b: (c) => <span className="ml-1 font-bold text-ink">{c}</span>,
            })}
          </p>
        </div>
        <Card className="mt-3 overflow-hidden">
          {rows.length === 0 ? (
            empty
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
                    {r.balance > 0 ? (
                      <Badge tone={client ? "income" : "expense"}>
                        {t(`list.balance.${kind}`, {
                          amount: fmt.cop(r.balance),
                        })}
                      </Badge>
                    ) : null}
                    <ChevronRight size={18} className="text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {hasMore ? (
          <div className="mt-3 flex flex-col items-center gap-1">
            <Link href={seeMoreHref} scroll={false} replace className="rounded-xl border border-line-strong bg-card px-5 py-2.5 text-sm font-semibold transition hover:bg-surface">
              {t("list.seeMore")}
            </Link>
            <span className="text-xs text-subtle">
              {t("list.showing", {
                shown: fmt.group(rows.length),
                total: fmt.group(matching),
              })}
            </span>
          </div>
        ) : null}
        <div className="sticky bottom-[76px] z-20 mt-auto pt-4">
          <Button variant="brand" size="lg" className="w-full shadow-float" onClick={() => setAdding(true)}>
            <UserPlus size={20} /> {t(`list.add.${kind}`)}
          </Button>
        </div>
      </div>

      {/* Desktop */}
      <div className="mt-4 hidden md:block">
        {rows.length === 0 ? (
          <Card>{empty}</Card>
        ) : (
          <TableCard
            footer={
              <div className="flex items-center justify-between gap-4">
                {hasMore ? (
                  <Link href={seeMoreHref} scroll={false} replace className="font-semibold text-ink underline-offset-4 hover:underline">
                    {t("list.seeMore")}
                  </Link>
                ) : (
                  <span className="text-muted">
                    {t("list.showing", {
                      shown: fmt.group(rows.length),
                      total: fmt.group(matching),
                    })}
                  </span>
                )}
                <span className="text-muted">
                  {t("list.table.pageTotal")} <span className={cn("ml-2 font-semibold tnum", pageBalance > 0 ? (client ? "text-income" : "text-expense") : "text-ink")}>{fmt.cop(pageBalance)}</span>
                </span>
              </div>
            }
          >
            <Table>
              <THead sticky>
                <Th>{t("list.table.name")}</Th>
                <Th>{t("list.table.phone")}</Th>
                <Th>{t("list.table.note")}</Th>
                <Th align="right">{t(`detail.balance.${kind}`)}</Th>
                <Th align="right">
                  <span className="sr-only">{t("list.table.actions")}</span>
                </Th>
              </THead>
              <tbody>
                {rows.map((r) => (
                  <Tr key={r.id} href={`${base}/${r.id}`} label={r.name}>
                    <Td>
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={r.name} size="sm" />
                        <span className="max-w-[280px] truncate font-semibold">{r.name}</span>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-muted tnum">{r.phone ?? "—"}</Td>
                    <Td className="max-w-[260px] truncate text-muted">{r.note ?? "—"}</Td>
                    <Td align="right" className={cn("whitespace-nowrap font-semibold tnum", r.balance > 0 ? (client ? "text-income" : "text-expense") : "text-subtle")}>
                      {r.balance > 0 ? fmt.cop(r.balance) : t("list.upToDate")}
                    </Td>
                    <Td align="right" className="w-24">
                      {r.phone ? (
                        <CellAction className="opacity-60 transition group-hover:opacity-100">
                          <a
                            href={`tel:${r.phone}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-card hover:text-ink"
                            aria-label={t("list.callName", { name: r.name })}
                            title={t("list.callName", { name: r.name })}
                          >
                            <Phone size={15} />
                          </a>
                          <a
                            href={`https://wa.me/${waNumber(r.phone)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-income hover:bg-income-soft"
                            aria-label={t("list.whatsappName", {
                              name: r.name,
                            })}
                            title={t("list.whatsappName", { name: r.name })}
                          >
                            <MessageCircle size={15} />
                          </a>
                        </CellAction>
                      ) : null}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableCard>
        )}
      </div>

      <Sheet
        open={adding}
        onClose={() => {
          setAdding(false);
          if (params.get("new")) router.replace(pathname, { scroll: false });
        }}
        title={t(`list.add.${kind}`)}
      >
        {adding ? <ContactForm kind={kind} canSetCredit={canSetCredit} onDone={(c) => (setAdding(false), c && router.push(`${base}/${c.id}`))} /> : null}
      </Sheet>
    </>
  );
}

export function ContactHeaderCard({
  kind,
  contact,
  canDelete,
  canSetCredit,
}: {
  kind: "client" | "supplier";
  contact: ContactData & { createdAt: string };
  canDelete: boolean;
  canSetCredit: boolean;
}) {
  const router = useRouter();
  const { toast } = useApp();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = useTranslations("contacts");
  const tc = useTranslations("common");
  async function remove() {
    setBusy(true);
    const { error } = await send("DELETE", `/api/${kind === "client" ? "clients" : "suppliers"}/${contact.id}`);
    setBusy(false);
    if (error) return toast(error, "error");
    toast(t("header.deleted"));
    router.push(kind === "client" ? "/clients" : "/suppliers");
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
            <a
              href={`https://wa.me/${waNumber(contact.phone)}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-line font-semibold text-income hover:bg-income-soft"
            >
              <MessageCircle size={17} /> WhatsApp
            </a>
          </>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-sm font-semibold text-muted hover:bg-surface"
          >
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
