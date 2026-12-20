"use client";

import type { Role } from "@prisma/client";
import { Archive, ArchiveRestore, Building2, Check, Download, FileText, ImageIcon, Plus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { ComingSoon } from "./ui/coming-soon";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BUSINESS_TYPES, CATEGORY_ICONS } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import { LanguageSwitcher } from "./language-switcher";
import { useApp } from "./shell/app-provider";
import { Avatar, Badge, Button, buttonClass, Card, cn, ErrorText, Field, inputClass } from "./ui/core";
import { CategoryIcon } from "./ui/icons";
import { Toggle } from "./ui/inputs";
import { Sheet } from "./ui/sheet";

export function useSubmit() {
  const router = useRouter();
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(method: "POST" | "PATCH" | "DELETE", url: string, body: unknown, success: string) {
    setBusy(true);
    setError(null);
    const r = await send(method, url, body);
    setBusy(false);
    if (r.error) {
      setError(r.error);
      return false;
    }
    toast(success);
    router.refresh();
    return true;
  }
  return { busy, error, run, setError };
}

export function BusinessSettings({ business, canEdit }: { business: { name: string; category: string; phone: string | null; address: string | null; taxId: string | null }; canEdit: boolean }) {
  const [f, setF] = useState({ name: business.name, category: business.category, phone: business.phone ?? "", address: business.address ?? "", taxId: business.taxId ?? "" });
  const { busy, error, run } = useSubmit();
  const t = useTranslations("settings.business");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Card className="p-5">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          run("PATCH", "/api/businesses/current", { ...f, phone: f.phone || null, address: f.address || null, taxId: f.taxId || null }, t("updated"));
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-line-strong p-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-subtle">
            <ImageIcon size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {t("logo")} <ComingSoon />
            </p>
            <p className="text-sm text-muted">{t("logoHint")}</p>
          </div>
        </div>
        <fieldset disabled={!canEdit} className="space-y-4">
          <Field label={t("name")} required>
            <input className={inputClass} value={f.name} onChange={set("name")} maxLength={120} required />
          </Field>
          <Field label={t("type")}>
            <select className={inputClass} value={f.category} onChange={set("category")}>
              {[...new Set([f.category, ...BUSINESS_TYPES.map((k) => tc(`businessType.${k}`))])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("phone")}>
              <input className={inputClass} value={f.phone} onChange={set("phone")} maxLength={40} />
            </Field>
            <Field label={t("taxId")}>
              <input className={inputClass} value={f.taxId} onChange={set("taxId")} maxLength={40} />
            </Field>
          </div>
          <Field label={t("address")} hint={t("addressHint")}>
            <input className={inputClass} value={f.address} onChange={set("address")} maxLength={200} />
          </Field>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        {canEdit ? (
          <Button type="submit" disabled={busy}>
            {busy ? tCommon("saving") : tCommon("saveChanges")}
          </Button>
        ) : (
          <p className="text-sm text-muted">{t("readOnly")}</p>
        )}
      </form>
    </Card>
  );
}

type Member = { id: string; role: Role; user: { id: string; name: string; email: string } };
export function TeamSettings({ members, meId, canManage }: { members: Member[]; meId: string; canManage: boolean }) {
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "EMPLOYEE" as "ADMIN" | "EMPLOYEE" });
  const { busy, error, run } = useSubmit();
  const [removing, setRemoving] = useState<Member | null>(null);
  const t = useTranslations("settings.team");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  return (
    <>
      <Card className="divide-y divide-line overflow-hidden">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3.5">
            <Avatar name={m.user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {m.user.name} {m.user.id === meId ? <span className="font-normal text-muted">{t("you")}</span> : null}
              </p>
              <p className="truncate text-sm text-muted">{m.user.email}</p>
            </div>
            {canManage && m.role !== "OWNER" ? (
              <>
                <select aria-label={t("role")} className="h-9 rounded-lg border border-line bg-white px-2 text-sm font-medium" value={m.role} onChange={(e) => run("PATCH", `/api/members/${m.id}`, { role: e.target.value }, t("roleUpdated"))}>
                  <option value="ADMIN">{tc("role.ADMIN")}</option>
                  <option value="EMPLOYEE">{tc("role.EMPLOYEE")}</option>
                </select>
                <button onClick={() => setRemoving(m)} className="rounded-lg p-2 text-muted hover:bg-expense-soft hover:text-expense" aria-label={t("removeAria")}>
                  <Trash2 size={17} />
                </button>
              </>
            ) : (
              <Badge tone={m.role === "OWNER" ? "brand" : "neutral"}>{tc(`role.${m.role}`)}</Badge>
            )}
          </div>
        ))}
      </Card>
      <div className="mt-3 rounded-2xl bg-info-soft p-4 text-sm text-info">
        {t.rich("rolesHelp", { b: (c) => <b>{c}</b> })}
      </div>
      {canManage ? (
        <Button className="mt-4" onClick={() => setAdding(true)}>
          <UserPlus size={18} /> {t("addMember")}
        </Button>
      ) : null}
      <Sheet open={adding} onClose={() => setAdding(false)} title={t("addMember")} subtitle={t("addSubtitle")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run("POST", "/api/members", { email: f.email, role: f.role, name: f.name || undefined, password: f.password || undefined }, t("memberAdded"));
            if (ok) {
              setAdding(false);
              setF({ name: "", email: "", password: "", role: "EMPLOYEE" });
            }
          }}
        >
          <Field label={tCommon("email")} required>
            <input className={inputClass} type="email" value={f.email} onChange={(e) => setF((s) => ({ ...s, email: e.target.value }))} required />
          </Field>
          <Field label={tCommon("name")} hint={t("nameHint")}>
            <input className={inputClass} value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} />
          </Field>
          <Field label={t("initialPassword")} hint={t("initialPasswordHint")}>
            <input className={inputClass} type="text" autoComplete="off" value={f.password} onChange={(e) => setF((s) => ({ ...s, password: e.target.value }))} />
          </Field>
          <Field label={t("role")}>
            <select className={inputClass} value={f.role} onChange={(e) => setF((s) => ({ ...s, role: e.target.value as "ADMIN" | "EMPLOYEE" }))}>
              <option value="EMPLOYEE">{tc("role.EMPLOYEE")}</option>
              <option value="ADMIN">{tc("role.ADMIN")}</option>
            </select>
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? t("adding") : tCommon("add")}
          </Button>
        </form>
      </Sheet>
      <Sheet open={!!removing} onClose={() => setRemoving(null)} title={t("removeTitle", { name: removing?.user.name ?? "" })}>
        <p className="text-[15px] text-muted">{t("removeBody")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setRemoving(null)}>
            {tCommon("cancel")}
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={async () => removing && (await run("DELETE", `/api/members/${removing.id}`, undefined, t("memberRemoved"))) && setRemoving(null)}>
            {tCommon("remove")}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

type Cat = { id: string; name: string; icon: string; isPurchase: boolean; archived: boolean; _count: { transactions: number } };
export function CategorySettings({ categories, canEdit }: { categories: Cat[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<Cat | "new" | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("receipt");
  const [isPurchase, setIsPurchase] = useState(false);
  const { busy, error, run } = useSubmit();
  const t = useTranslations("settings.categories");
  const tCommon = useTranslations("common");
  function open(c: Cat | "new") {
    setEditing(c);
    setName(c === "new" ? "" : c.name);
    setIcon(c === "new" ? "receipt" : c.icon);
    setIsPurchase(c === "new" ? false : c.isPurchase);
  }
  return (
    <>
      <Card className="divide-y divide-line overflow-hidden">
        {categories.map((c) => (
          <div key={c.id} className={cn("flex items-center gap-3 px-4 py-3", c.archived && "opacity-50")}>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-expense-soft text-expense">
              <CategoryIcon icon={c.icon} />
            </span>
            <button disabled={!canEdit} onClick={() => open(c)} className="min-w-0 flex-1 text-left">
              <p className="truncate font-medium">{c.name}</p>
              <p className="text-xs text-muted">
                {[t("count", { count: c._count.transactions }), c.isPurchase && t("addsToInventory"), c.archived && t("archived")].filter(Boolean).join(" · ")}
              </p>
            </button>
            {canEdit ? (
              <button onClick={() => run("PATCH", `/api/categories/${c.id}`, { archived: !c.archived }, c.archived ? t("restoredToast") : t("archivedToast"))} className="rounded-lg p-2 text-muted hover:bg-surface" aria-label={c.archived ? t("restore") : t("archive")} title={c.archived ? t("restore") : t("archive")}>
                {c.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
              </button>
            ) : null}
          </div>
        ))}
      </Card>
      {canEdit ? (
        <Button className="mt-4" onClick={() => open("new")}>
          <Plus size={18} /> {t("new")}
        </Button>
      ) : null}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? t("new") : t("edit")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = editing === "new" ? await run("POST", "/api/categories", { name, icon, isPurchase }, t("created")) : editing && (await run("PATCH", `/api/categories/${editing.id}`, { name, icon, isPurchase }, t("updated")));
            if (ok) setEditing(null);
          }}
        >
          <Field label={tCommon("name")} required>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </Field>
          <Field label={t("icon")}>
            <div className="grid grid-cols-5 gap-2">
              {CATEGORY_ICONS.map((i) => (
                <button key={i} type="button" onClick={() => setIcon(i)} className={cn("flex h-12 items-center justify-center rounded-xl border-2 transition", icon === i ? "border-ink bg-brand-soft" : "border-line hover:border-line-strong")} aria-label={i}>
                  <CategoryIcon icon={i} size={20} />
                </button>
              ))}
            </div>
          </Field>
          <Toggle checked={isPurchase} onChange={setIsPurchase} label={t("purchase")} description={t("purchaseHint")} />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !name.trim()}>
            {busy ? tCommon("saving") : tCommon("save")}
          </Button>
        </form>
      </Sheet>
    </>
  );
}

export function AccountSettings({ user }: { user: { name: string; email: string } }) {
  const [name, setName] = useState(user.name);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const a = useSubmit();
  const b = useSubmit();
  const t = useTranslations("settings.account");
  const tCommon = useTranslations("common");
  return (
    <div className="grid gap-4">
      <Card className="p-5">
        <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), a.run("PATCH", "/api/account", { name }, t("profileUpdated")))}>
          <Field label={tCommon("email")}>
            <input className={inputClass} value={user.email} disabled />
          </Field>
          <Field label={tCommon("name")} required>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
          </Field>
          <ErrorText>{a.error}</ErrorText>
          <Button type="submit" disabled={a.busy}>
            {tCommon("save")}
          </Button>
        </form>
      </Card>
      <Card className="p-5">
        <p className="font-semibold">{t("language")}</p>
        <p className="mb-4 text-sm text-muted">{t("languageHint")}</p>
        <LanguageSwitcher variant="select" className="w-full" />
      </Card>
      <Card className="p-5">
        <p className="mb-4 font-semibold">{t("changePassword")}</p>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await b.run("PATCH", "/api/account", { currentPassword: cur, newPassword: next }, t("passwordUpdated"))) {
              setCur("");
              setNext("");
            }
          }}
        >
          <Field label={t("currentPassword")}>
            <input className={inputClass} type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required />
          </Field>
          <Field label={t("newPassword")} hint={t("passwordHint")}>
            <input className={inputClass} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          </Field>
          <ErrorText>{b.error}</ErrorText>
          <Button type="submit" disabled={b.busy}>
            {t("updatePassword")}
          </Button>
        </form>
      </Card>
      <DataExportCard />
      <LegalCard />
      <DeleteAccountCard />
    </div>
  );
}

/** Ley 1581 access right: the owner downloads every record of the active business as JSON. */
function DataExportCard() {
  const { session } = useApp();
  const t = useTranslations("account.settings");
  const isOwner = session.role === "OWNER";
  return (
    <Card className="p-5">
      <p className="font-semibold">{t("dataTitle")}</p>
      <p className="mb-4 text-sm text-muted">{t("dataBody", { business: session.business.name })}</p>
      {isOwner ? (
        <a href="/api/account/export" download className={buttonClass("outline")}>
          <Download size={18} /> {t("download")}
        </a>
      ) : (
        <p className="text-sm text-muted">{t("ownerOnly")}</p>
      )}
    </Card>
  );
}

function LegalCard() {
  const t = useTranslations("account.settings");
  const tl = useTranslations("legal.common");
  return (
    <Card className="p-5">
      <p className="font-semibold">{t("legalTitle")}</p>
      <p className="mb-3 text-sm text-muted">{t("legalBody")}</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/terminos" target="_blank" className={buttonClass("soft", "sm")}>
          <FileText size={16} /> {tl("terms")}
        </Link>
        <Link href="/privacidad" target="_blank" className={buttonClass("soft", "sm")}>
          <ShieldCheck size={16} /> {tl("privacy")}
        </Link>
      </div>
    </Card>
  );
}

/** Danger zone: permanent deletion, confirmed with the current password. */
function DeleteAccountCard() {
  const t = useTranslations("account.settings");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await send("DELETE", "/api/account", { password });
    if (r.error) {
      setBusy(false);
      return setError(r.error);
    }
    window.location.href = "/login";
  }

  return (
    <Card className="border-expense/30 p-5">
      <p className="font-semibold text-expense">{t("deleteTitle")}</p>
      <p className="mt-1 text-sm text-muted">{t("deleteBody")}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>{t("deleteSolo")}</li>
        <li>{t("deleteMemberships")}</li>
        <li>{t("deleteAccount")}</li>
      </ul>
      <p className="mt-3 text-sm font-medium text-ink">{t("deleteOwnerNote")}</p>
      <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
        <Trash2 size={18} /> {t("deleteButton")}
      </Button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setPassword("");
          setError(null);
        }}
        title={t("confirmTitle")}
        subtitle={t("confirmBody")}
      >
        <form className="space-y-4" onSubmit={confirm}>
          <Field label={t("confirmPassword")} required>
            <input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="soft" size="lg" onClick={() => setOpen(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" variant="expense" size="lg" disabled={busy || !password}>
              {busy ? t("deleting") : t("confirmSubmit")}
            </Button>
          </div>
        </form>
      </Sheet>
    </Card>
  );
}

export function BusinessesSettings() {
  const { session } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const t = useTranslations("settings.businesses");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const typeLabels = BUSINESS_TYPES.map((k) => tc(`businessType.${k}`));
  const [category, setCategory] = useState(typeLabels[0]);
  const { busy, error, run } = useSubmit();
  return (
    <div className="grid gap-4">
      <Card className="divide-y divide-line overflow-hidden">
        {session.businesses.map((b) => (
          <div key={b.id} className="flex items-center gap-3 px-4 py-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft">
              <Building2 size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{b.name}</p>
              <p className="text-sm text-muted">
                {b.category} · {tc(`role.${b.role}`)}
              </p>
            </div>
            {b.id === session.business.id ? (
              <Badge tone="dark">
                <Check size={12} /> {t("active")}
              </Badge>
            ) : (
              <Button size="sm" variant="soft" onClick={async () => (await run("POST", "/api/businesses/switch", { businessId: b.id }, t("switched", { name: b.name }))) && router.push("/")}>
                {t("switch")}
              </Button>
            )}
          </div>
        ))}
      </Card>
      <Card className="p-5">
        <p className="font-semibold">{t("createTitle")}</p>
        <p className="mb-4 text-sm text-muted">{t("createBody")}</p>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("POST", "/api/businesses", { name, category }, t("created"))) {
              setName("");
              router.push("/");
            }
          }}
        >
          <Field label={tCommon("name")} required>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder={t("namePlaceholder")} />
          </Field>
          <Field label={t("type")}>
            <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              {typeLabels.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy || !name.trim()}>
            <Plus size={18} /> {t("create")}
          </Button>
        </form>
      </Card>
    </div>
  );
}
