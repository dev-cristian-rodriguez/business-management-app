"use client";

import { Check, ChevronDown, LogOut, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/clientApi";
import { useApp } from "./appProvider";
import { Avatar, cn } from "../ui/core";
import { Sheet } from "../ui/sheet";

export async function logout() {
  await send("POST", "/api/auth/logout");
  window.location.href = "/login";
}

export function BusinessSwitcher({ variant }: { variant: "bar" | "sidebar" | "compact" }) {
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
        title={variant === "compact" ? session.business.name : undefined}
        aria-label={variant === "compact" ? t("switcher.title") : undefined}
        className={cn(
          "flex min-w-0 items-center gap-3 text-left",
          variant === "sidebar" && "w-full rounded-xl border border-line bg-surface/60 p-2 transition hover:border-line-strong hover:bg-surface",
          variant === "compact" && "mx-auto justify-center rounded-xl p-1 transition hover:bg-surface",
        )}
      >
        <span
          className={cn(
            "flex shrink-0 items-center justify-center",
            variant === "bar" ? "h-11 w-11 rounded-full bg-bar-avatar text-bar-avatar-ink shadow-sm" : "h-9 w-9 rounded-lg bg-brand text-[#16212e]",
          )}
        >
          <span className="text-[13px] font-bold">{session.business.name.slice(0, 2).toUpperCase()}</span>
        </span>
        {variant === "compact" ? null : (
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            <span className={cn("truncate font-bold leading-tight", variant === "bar" ? "text-[17px]" : "text-[14.5px]")}>{session.business.name}</span>
            <ChevronDown size={variant === "bar" ? 18 : 15} className="shrink-0" />
          </span>
          <span className={cn("block truncate", variant === "bar" ? "text-sm text-bar-ink/70" : "text-xs text-muted")}>{tc(`role.${session.role}`)}</span>
        </span>
        )}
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
          <Link href="/settings?tab=businesses" onClick={() => setOpen(false)} className="flex h-12 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-surface">
            <Plus size={20} /> {t("switcher.createAnother")}
          </Link>
          <Link href="/settings" onClick={() => setOpen(false)} className="flex h-12 items-center gap-3 rounded-xl px-3 font-semibold hover:bg-surface">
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
