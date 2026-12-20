"use client";

import { CloudOff, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useFmt } from "@/i18n/client";
import { isPermanentRejection, type OutboxItem, markAttempt, outboxSnapshot, parseOutbox, postJson, readOutbox, removeFromOutbox, subscribeOutbox } from "@/lib/outbox";
import { useApp } from "../shell/app-provider";
import { Button } from "../ui/core";
import { Sheet } from "../ui/sheet";

const RETRY_MS = 30_000;

/**
 * Re-posts sales/expenses saved offline (see lib/outbox): on load, on the `online` event and
 * every 30 s while anything is pending. Shows a "N pending to sync" pill with a sheet listing them.
 */
export function OutboxSync() {
  const { toast, session } = useApp();
  const businessId = session.business.id;
  const userId = session.user.id;
  const router = useRouter();
  const t = useTranslations("sales.outbox");
  const fmt = useFmt();
  const raw = useSyncExternalStore(subscribeOutbox, outboxSnapshot, () => null);
  // Only this session's items: re-posting under another business/user would record them in the wrong place.
  const mine = useCallback((i: OutboxItem) => i.businessId === businessId && i.userId === userId, [businessId, userId]);
  const items = useMemo(() => parseOutbox(raw).filter(mine), [raw, mine]);
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const running = useRef(false);

  const sync = useCallback(
    async (manual = false) => {
      if (running.current) return;
      const queue = readOutbox().filter(mine);
      if (!queue.length) return;
      running.current = true;
      setSyncing(true);
      let synced = 0;
      let offline = false;
      for (const item of queue) {
        const r = await postJson(item.url, item.body);
        if (r.status === "ok") {
          removeFromOutbox(item.id);
          synced++;
        } else if (r.status === "network") {
          offline = true;
          break;
        } else if (isPermanentRejection(r.httpStatus, r.code)) {
          // The server will never accept it (e.g. stock ran out, credit limit): drop it and say so.
          removeFromOutbox(item.id);
          toast(t("rejected", { kind: item.kind, amount: fmt.cop(item.amount), error: r.error ?? `${r.httpStatus}` }), "error");
        } else {
          markAttempt(item.id);
          if (r.httpStatus === 401 || r.httpStatus === 403) break; // signed out / password change pending: wait
        }
      }
      running.current = false;
      setSyncing(false);
      if (synced) {
        toast(t("synced", { count: synced }));
        router.refresh();
      } else if (manual && offline) toast(t("stillOffline"), "error");
    },
    [toast, t, fmt, router, mine],
  );

  // On load and whenever the connection comes back.
  useEffect(() => {
    const kick = () => void sync();
    const first = setTimeout(kick, 1500);
    window.addEventListener("online", kick);
    return () => {
      clearTimeout(first);
      window.removeEventListener("online", kick);
    };
  }, [sync]);

  // Periodic retry only while something is pending.
  const pending = items.length > 0;
  useEffect(() => {
    if (!pending) return;
    const id = setInterval(() => void sync(), RETRY_MS);
    return () => clearInterval(id);
  }, [pending, sync]);

  if (!pending) return null;
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-2 z-[70] flex justify-center px-4 print:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-warn/40 bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-float"
        >
          {syncing ? <RefreshCw size={14} className="animate-spin" /> : <CloudOff size={14} className="text-warn" />}
          {t("pending", { count: items.length })}
        </button>
      </div>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("title")}
        subtitle={t("body")}
        footer={
          <Button size="lg" className="w-full" disabled={syncing} onClick={() => void sync(true)}>
            <RefreshCw size={18} className={syncing ? "animate-spin" : undefined} /> {syncing ? t("syncing") : t("retryNow")}
          </Button>
        }
      >
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-medium">{t(`kind.${i.kind}`)}</p>
                <p className="text-xs text-muted">
                  {fmt.shortDateTime(new Date(i.createdAt))}
                  {i.attempts ? ` · ${t("attempts", { count: i.attempts })}` : ""}
                </p>
              </div>
              <span className="font-semibold tnum">{fmt.cop(i.amount)}</span>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
