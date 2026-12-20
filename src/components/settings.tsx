"use client";

import type { Role } from "@prisma/client";
import { Archive, ArchiveRestore, Building2, Check, ImageIcon, Plus, Trash2, UserPlus } from "lucide-react";
import { ComingSoon } from "./ui/coming-soon";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BUSINESS_CATEGORIES, CATEGORY_ICONS, ROLE_LABEL } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import { useApp } from "./shell/app-provider";
import { Avatar, Badge, Button, Card, cn, ErrorText, Field, inputClass } from "./ui/core";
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
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Card className="p-5">
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          run("PATCH", "/api/businesses/current", { ...f, phone: f.phone || null, address: f.address || null, taxId: f.taxId || null }, "Negocio actualizado");
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-line-strong p-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-subtle">
            <ImageIcon size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              Logo del negocio <ComingSoon />
            </p>
            <p className="text-sm text-muted">Aparecerá en comprobantes y cotizaciones cuando se active el almacenamiento de archivos.</p>
          </div>
        </div>
        <fieldset disabled={!canEdit} className="space-y-4">
          <Field label="Nombre del negocio" required>
            <input className={inputClass} value={f.name} onChange={set("name")} maxLength={120} required />
          </Field>
          <Field label="Tipo de negocio">
            <select className={inputClass} value={f.category} onChange={set("category")}>
              {[...new Set([f.category, ...BUSINESS_CATEGORIES])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Teléfono">
              <input className={inputClass} value={f.phone} onChange={set("phone")} maxLength={40} />
            </Field>
            <Field label="NIT / Documento">
              <input className={inputClass} value={f.taxId} onChange={set("taxId")} maxLength={40} />
            </Field>
          </div>
          <Field label="Dirección" hint="Aparece en comprobantes y cotizaciones.">
            <input className={inputClass} value={f.address} onChange={set("address")} maxLength={200} />
          </Field>
        </fieldset>
        <ErrorText>{error}</ErrorText>
        {canEdit ? (
          <Button type="submit" disabled={busy}>
            {busy ? "Guardando..." : "Guardar cambios"}
          </Button>
        ) : (
          <p className="text-sm text-muted">Solo propietarios y administradores pueden editar el negocio.</p>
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
  return (
    <>
      <Card className="divide-y divide-line overflow-hidden">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3.5">
            <Avatar name={m.user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {m.user.name} {m.user.id === meId ? <span className="font-normal text-muted">(tú)</span> : null}
              </p>
              <p className="truncate text-sm text-muted">{m.user.email}</p>
            </div>
            {canManage && m.role !== "OWNER" ? (
              <>
                <select aria-label="Rol" className="h-9 rounded-lg border border-line bg-white px-2 text-sm font-medium" value={m.role} onChange={(e) => run("PATCH", `/api/members/${m.id}`, { role: e.target.value }, "Rol actualizado")}>
                  <option value="ADMIN">{ROLE_LABEL.ADMIN}</option>
                  <option value="EMPLOYEE">{ROLE_LABEL.EMPLOYEE}</option>
                </select>
                <button onClick={() => setRemoving(m)} className="rounded-lg p-2 text-muted hover:bg-expense-soft hover:text-expense" aria-label="Quitar del equipo">
                  <Trash2 size={17} />
                </button>
              </>
            ) : (
              <Badge tone={m.role === "OWNER" ? "brand" : "neutral"}>{ROLE_LABEL[m.role]}</Badge>
            )}
          </div>
        ))}
      </Card>
      <div className="mt-3 rounded-2xl bg-info-soft p-4 text-sm text-info">
        <b>Propietario:</b> todo. <b>Administrador:</b> todo excepto gestionar el equipo. <b>Empleado:</b> registra ventas, gastos y abonos; no edita catálogo ni elimina transacciones.
      </div>
      {canManage ? (
        <Button className="mt-4" onClick={() => setAdding(true)}>
          <UserPlus size={18} /> Agregar miembro
        </Button>
      ) : null}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Agregar miembro" subtitle="Si el correo ya tiene cuenta, solo se agrega al negocio.">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run("POST", "/api/members", { email: f.email, role: f.role, name: f.name || undefined, password: f.password || undefined }, "Miembro agregado");
            if (ok) {
              setAdding(false);
              setF({ name: "", email: "", password: "", role: "EMPLOYEE" });
            }
          }}
        >
          <Field label="Correo" required>
            <input className={inputClass} type="email" value={f.email} onChange={(e) => setF((s) => ({ ...s, email: e.target.value }))} required />
          </Field>
          <Field label="Nombre" hint="Solo si es una cuenta nueva.">
            <input className={inputClass} value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} />
          </Field>
          <Field label="Contraseña inicial" hint="Solo si es una cuenta nueva. Mínimo 8 caracteres. La persona deberá cambiarla al iniciar sesión por primera vez.">
            <input className={inputClass} type="text" autoComplete="off" value={f.password} onChange={(e) => setF((s) => ({ ...s, password: e.target.value }))} />
          </Field>
          <Field label="Rol">
            <select className={inputClass} value={f.role} onChange={(e) => setF((s) => ({ ...s, role: e.target.value as "ADMIN" | "EMPLOYEE" }))}>
              <option value="EMPLOYEE">{ROLE_LABEL.EMPLOYEE}</option>
              <option value="ADMIN">{ROLE_LABEL.ADMIN}</option>
            </select>
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Agregando..." : "Agregar"}
          </Button>
        </form>
      </Sheet>
      <Sheet open={!!removing} onClose={() => setRemoving(null)} title={`¿Quitar a ${removing?.user.name}?`}>
        <p className="text-[15px] text-muted">Perderá acceso a este negocio. Sus registros se conservan.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setRemoving(null)}>
            Cancelar
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={async () => removing && (await run("DELETE", `/api/members/${removing.id}`, undefined, "Miembro removido")) && setRemoving(null)}>
            Quitar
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
                {c._count.transactions} gastos{c.isPurchase ? " · suma al inventario" : ""}
                {c.archived ? " · archivada" : ""}
              </p>
            </button>
            {canEdit ? (
              <button onClick={() => run("PATCH", `/api/categories/${c.id}`, { archived: !c.archived }, c.archived ? "Categoría restaurada" : "Categoría archivada")} className="rounded-lg p-2 text-muted hover:bg-surface" aria-label={c.archived ? "Restaurar" : "Archivar"} title={c.archived ? "Restaurar" : "Archivar"}>
                {c.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
              </button>
            ) : null}
          </div>
        ))}
      </Card>
      {canEdit ? (
        <Button className="mt-4" onClick={() => open("new")}>
          <Plus size={18} /> Nueva categoría
        </Button>
      ) : null}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === "new" ? "Nueva categoría" : "Editar categoría"}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = editing === "new" ? await run("POST", "/api/categories", { name, icon, isPurchase }, "Categoría creada") : editing && (await run("PATCH", `/api/categories/${editing.id}`, { name, icon, isPurchase }, "Categoría actualizada"));
            if (ok) setEditing(null);
          }}
        >
          <Field label="Nombre" required>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
          </Field>
          <Field label="Ícono">
            <div className="grid grid-cols-5 gap-2">
              {CATEGORY_ICONS.map((i) => (
                <button key={i} type="button" onClick={() => setIcon(i)} className={cn("flex h-12 items-center justify-center rounded-xl border-2 transition", icon === i ? "border-ink bg-brand-soft" : "border-line hover:border-line-strong")} aria-label={i}>
                  <CategoryIcon icon={i} size={20} />
                </button>
              ))}
            </div>
          </Field>
          <Toggle checked={isPurchase} onChange={setIsPurchase} label="Compra de productos" description="Permite sumar unidades al inventario al registrar el gasto." />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !name.trim()}>
            {busy ? "Guardando..." : "Guardar"}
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
  return (
    <div className="grid gap-4">
      <Card className="p-5">
        <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), a.run("PATCH", "/api/account", { name }, "Perfil actualizado"))}>
          <Field label="Correo">
            <input className={inputClass} value={user.email} disabled />
          </Field>
          <Field label="Nombre" required>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
          </Field>
          <ErrorText>{a.error}</ErrorText>
          <Button type="submit" disabled={a.busy}>
            Guardar
          </Button>
        </form>
      </Card>
      <Card className="p-5">
        <p className="mb-4 font-semibold">Cambiar contraseña</p>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await b.run("PATCH", "/api/account", { currentPassword: cur, newPassword: next }, "Contraseña actualizada. Cerramos tu sesión en los demás dispositivos.")) {
              setCur("");
              setNext("");
            }
          }}
        >
          <Field label="Contraseña actual">
            <input className={inputClass} type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required />
          </Field>
          <Field label="Nueva contraseña" hint="Mínimo 8 caracteres.">
            <input className={inputClass} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          </Field>
          <ErrorText>{b.error}</ErrorText>
          <Button type="submit" disabled={b.busy}>
            Actualizar contraseña
          </Button>
        </form>
      </Card>
    </div>
  );
}

export function BusinessesSettings() {
  const { session } = useApp();
  const router = useRouter();
  const [name, setName] = useState("");
  const [category, setCategory] = useState(BUSINESS_CATEGORIES[0]);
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
                {b.category} · {ROLE_LABEL[b.role]}
              </p>
            </div>
            {b.id === session.business.id ? (
              <Badge tone="dark">
                <Check size={12} /> Activo
              </Badge>
            ) : (
              <Button size="sm" variant="soft" onClick={async () => (await run("POST", "/api/businesses/switch", { businessId: b.id }, `Ahora estás en ${b.name}`)) && router.push("/")}>
                Cambiar
              </Button>
            )}
          </div>
        ))}
      </Card>
      <Card className="p-5">
        <p className="font-semibold">Crear otro negocio</p>
        <p className="mb-4 text-sm text-muted">Cada negocio tiene su propio inventario, clientes, balance y equipo.</p>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("POST", "/api/businesses", { name, category }, "Negocio creado")) {
              setName("");
              router.push("/");
            }
          }}
        >
          <Field label="Nombre" required>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder="Ej: Carnes El Corral" />
          </Field>
          <Field label="Tipo de negocio">
            <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              {BUSINESS_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy || !name.trim()}>
            <Plus size={18} /> Crear negocio
          </Button>
        </form>
      </Card>
    </div>
  );
}
