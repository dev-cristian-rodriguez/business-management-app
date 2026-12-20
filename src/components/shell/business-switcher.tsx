"use client";

import { Check, ChevronDown, LogOut, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/client-api";
import { useApp } from "./app-provider";
import { Avatar, cn } from "../ui/core";
import { Sheet } from "../ui/sheet";

export async function logout() {
  await send("POST", "/api/auth/logout");
  window.location.href = "/login";
}

export function BusinessSwitcher({ variant }: { variant: "bar" | "sidebar" }) {
  const { session, toast } = useApp();
  const t = useTranslations("shell");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function switchTo(id: string) {
    if (id === session.business.id) return setOpen(false);
    setBusy(id);
    const { error } = await send("POST", "/api/businesses/switch", { businessId: id });
    setBusy(null);
    if (error) return toast(error, "error");
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex min-w-0 items-center gap-3 text-left",
          variant === "sidebar" && "w-full rounded-2xl border border-line bg-white p-2.5 shadow-card transition hover:border-ink/20",
        )}
      >
        <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-white text-ink", variant === "bar" ? "h-11 w-11 shadow-sm" : "h-10 w-10 bg-brand")}>
          <span className="text-sm font-bold">{session.business.name.slice(0, 2).toUpperCase()}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            <span className="truncate text-[17px] font-bold leading-tight">{session.business.name}</span>
            <ChevronDown size={18} className="shrink-0" />
          </span>
          <span className={cn("block truncate text-sm", variant === "bar" ? "text-ink/70" : "text-muted")}>{tc(`role.${session.role}`)}</span>
        </span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title={t("switcher.title")} subtitle={session.user.email}>
        <ul className="space-y-2 pt-1">
          {session.businesses.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => switchTo(b.id)}
                className={cn("flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition", b.id === session.business.id ? "border-ink bg-brand-soft" : "border-line hover:border-ink/30")}
              >
                <Avatar name={b.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{b.name}</span>
                  <span className="block truncate text-sm text-muted">
                    {b.category} · {tc(`role.${b.role}`)}
                  </span>
                </span>
                {b.id === session.business.id ? <Check size={20} /> : busy === b.id ? <span className="text-xs text-muted">...</span> : null}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-2">
          <Link href="/configuracion?tab=negocios" onClick={() => setOpen(false)} className="flex h-12 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-surface">
            <Plus size={20} /> {t("switcher.createAnother")}
          </Link>
          <Link href="/configuracion" onClick={() => setOpen(false)} className="flex h-12 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-surface">
            <Settings size={20} /> {t("nav.settings")}
          </Link>
          <button type="button" onClick={logout} className="flex h-12 items-center gap-3 rounded-xl px-3 font-semibold text-expense hover:bg-expense-soft">
            <LogOut size={20} /> {tCommon("logout")}
          </button>
        </div>
      </Sheet>
    </>
  );
}
