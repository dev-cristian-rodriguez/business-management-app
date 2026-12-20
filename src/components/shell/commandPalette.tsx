"use client";

import { ArrowRight, FileText, MinusCircle, Package, PlusCircle, Search, ShoppingBag, Truck, User, Wallet, Zap, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFmt } from "@/i18n/client";
import { can } from "@/lib/catalog";
import { get } from "@/lib/clientApi";
import { useApp } from "./appProvider";
import { MAIN_NAV, moreNavFor } from "./nav";
import { cn } from "../ui/core";

type Entry = { id: string; group: string; label: string; sub?: string; icon: LucideIcon; href: string };
type Results = {
  clients: { id: string; name: string; phone: string | null }[];
  suppliers: { id: string; name: string; phone: string | null }[];
  products: { id: string; name: string; salePrice: number; stockQty: number; trackStock: boolean }[];
  transactions: { id: string; number: number; description: string; amount: number; type: "INCOME" | "EXPENSE" }[];
};

/** Case- and accent-insensitive "contains". */
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Ctrl/Cmd+K: jump to any page, start an action (new sale, expense…) or search customers,
 * suppliers, products and transactions (GET /api/search). Keyboard-first: ↑ ↓ Enter Esc.
 */
export function CommandPalette() {
  const { paletteOpen: open, setPaletteOpen: setOpen } = useApp();
  // Global shortcut.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);
  // Mounted only while open, so every opening starts from a clean state.
  return open && typeof document !== "undefined" ? <PaletteDialog onClose={() => setOpen(false)} /> : null;
}

function PaletteDialog({ onClose }: { onClose: () => void }) {
  const { session } = useApp();
  const t = useTranslations("shell");
  const fmt = useFmt();
  const router = useRouter();
  const [q, setQ] = useState("");
  /** Last server answer and the term it was for (results for an older term are ignored). */
  const [found, setFound] = useState<{ term: string; data: Results } | null>(null);
  const [activeRaw, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const term = q.trim();
  const results = found && found.term === term ? found.data : null;
  const loading = term.length >= 2 && !results;

  // Focus the input and lock page scroll while open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    input.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Debounced server search.
  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      const r = await get<Results>(`/api/search?q=${encodeURIComponent(term)}`, ctrl.signal);
      if (!ctrl.signal.aborted && r.data) setFound({ term, data: r.data });
    }, 180);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [term]);

  const entries = useMemo<Entry[]>(() => {
    const pages: Entry[] = [...MAIN_NAV, ...moreNavFor(session.role)].map((n) => ({ id: `page:${n.href}`, group: t("palette.pages"), label: t(`nav.${n.key}`), icon: n.icon, href: n.href }));
    const actions: Entry[] = [
      { id: "act:sale", label: t("newMenu.sale"), icon: ShoppingBag, href: "/sales/new?type=products" },
      { id: "act:quick", label: t("newMenu.quickSale"), icon: Zap, href: "/sales/new?type=free" },
      { id: "act:expense", label: t("newMenu.expense"), icon: MinusCircle, href: "/expenses/new" },
      ...(can.manageCatalog(session.role) ? [{ id: "act:product", label: t("newMenu.product"), icon: Package, href: "/inventory/new" }] : []),
      { id: "act:customer", label: t("newMenu.customer"), icon: User, href: "/clients?new=1" },
      { id: "act:supplier", label: t("newMenu.supplier"), icon: Truck, href: "/suppliers?new=1" },
      { id: "act:quote", label: t("newMenu.quote"), icon: FileText, href: "/quotes/new" },
      { id: "act:cash", label: t("newMenu.cashClosing"), icon: Wallet, href: "/cash" },
    ].map((a) => ({ ...a, group: t("palette.actions") }));
    const term = norm(q.trim());
    const match = (e: Entry) => !term || norm(e.label).includes(term);
    const found: Entry[] = results
      ? [
          ...results.clients.map((c) => ({ id: `c:${c.id}`, group: t("palette.customers"), label: c.name, sub: c.phone ?? undefined, icon: User, href: `/clients/${c.id}` })),
          ...results.suppliers.map((s) => ({ id: `s:${s.id}`, group: t("palette.suppliers"), label: s.name, sub: s.phone ?? undefined, icon: Truck, href: `/suppliers/${s.id}` })),
          ...results.products.map((p) => ({
            id: `p:${p.id}`,
            group: t("palette.products"),
            label: p.name,
            sub: `${fmt.cop(p.salePrice)}${p.trackStock ? ` · ${t("palette.stock", { qty: fmt.qty(p.stockQty) })}` : ""}`,
            icon: Package,
            href: `/inventory/${p.id}`,
          })),
          ...results.transactions.map((x) => ({ id: `t:${x.id}`, group: t("palette.transactions"), label: x.description, sub: `#${x.number} · ${x.type === "EXPENSE" ? "−" : ""}${fmt.cop(x.amount)}`, icon: x.type === "INCOME" ? PlusCircle : MinusCircle, href: `/transactions/${x.id}` })),
        ]
      : [];
    return [...actions.filter(match), ...pages.filter(match), ...found];
  }, [q, results, session.role, t, fmt]);

  const active = Math.min(activeRaw, Math.max(0, entries.length - 1));
  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(e: Entry | undefined) {
    if (!e) return;
    onClose();
    router.push(e.href);
  }
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(Math.min(entries.length - 1, active + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(Math.max(0, active - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(entries[active]);
    }
  }

  let lastGroup = "";
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-start justify-center p-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 animate-fade-in bg-black/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={t("palette.title")} className="relative flex max-h-[70vh] w-full max-w-2xl animate-pop flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-popover">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            placeholder={t("palette.placeholder")}
            className="h-14 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-subtle focus:outline-none"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={entries[active] ? `palette-${active}` : undefined}
          />
          <kbd className="rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-muted">{t("palette.keyEsc")}</kbd>
        </div>
        <div ref={list} id="palette-list" role="listbox" className="thin-scrollbar flex-1 overflow-y-auto p-2">
          {entries.map((e, i) => {
            const header = e.group !== lastGroup ? e.group : null;
            lastGroup = e.group;
            const Icon = e.icon;
            return (
              <div key={e.id}>
                {header ? <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-subtle first:pt-1">{header}</p> : null}
                <button
                  type="button"
                  id={`palette-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(e)}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition", i === active ? "bg-surface" : "hover:bg-surface/60")}
                >
                  <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line", i === active ? "bg-card text-ink" : "bg-surface text-muted")}>
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{e.label}</span>
                    {e.sub ? <span className="block truncate text-xs text-muted">{e.sub}</span> : null}
                  </span>
                  {i === active ? <ArrowRight size={15} className="shrink-0 text-muted" /> : null}
                </button>
              </div>
            );
          })}
          {loading ? <p className="px-3 py-3 text-sm text-muted">{t("palette.searching")}</p> : null}
          {!loading && term.length >= 2 && entries.length === 0 ? <p className="px-3 py-8 text-center text-sm text-muted">{t("palette.noResults", { q: term })}</p> : null}
        </div>
        <div className="flex items-center gap-4 border-t border-line bg-surface/60 px-4 py-2 text-[11px] text-muted">
          <span>
            <kbd className="font-semibold">↑↓</kbd> {t("palette.hintNavigate")}
          </span>
          <span>
            <kbd className="font-semibold">{t("palette.keyEnter")}</kbd> {t("palette.hintOpen")}
          </span>
          <span>
            <kbd className="font-semibold">{t("palette.keyEsc")}</kbd> {t("palette.hintClose")}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
