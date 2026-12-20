"use client";

import type { PaymentMethod } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useFmt } from "@/i18n/client";
import { send } from "@/lib/client-api";
import { uuid } from "@/lib/outbox";
import { useApp } from "../../shell/app-provider";
import { submitOrQueue } from "../resilient-submit";
import type { CartLine, Mode } from "./types";

export type Split = { method: PaymentMethod; amount: number | null };

/**
 * Checkout form state + submit. Lives above the steps so going back to the cart keeps it.
 * Sales carry a `clientRef` created once per checkout (kept across retries) so a retried or
 * offline-queued submit records one sale only.
 */
export function useCheckout(o: { mode: Mode; lines: CartLine[]; subtotal: number; quoteId?: string; initialClientId?: string; initialDebt?: boolean; defaultDate?: string; onQueued: () => void }) {
  const router = useRouter();
  const { today, toast, session } = useApp();
  const t = useTranslations("sales");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const quote = o.mode === "quote";

  const [status, setStatus] = useState<"PAID" | "CREDIT">(o.initialDebt ? "CREDIT" : "PAID");
  const [date, setDate] = useState(o.defaultDate ?? today);
  const [dueDate, setDueDate] = useState("");
  const [payCount, setPayCount] = useState(1);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [split, setSplit] = useState<Split[]>([]);
  const [discount, setDiscount] = useState<number | null>(null);
  const [pct, setPct] = useState("");
  const [clientId, setClientId] = useState(o.initialClientId ?? "");
  const [freeAmount, setFreeAmount] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [error, setError] = useState<{ message: string; code: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const clientRef = useRef<string | null>(null);

  const subtotal = o.mode === "free" ? (freeAmount ?? 0) : o.subtotal;
  const disc = Math.min(discount ?? 0, subtotal);
  const total = subtotal - disc;
  const splitSum = split.reduce((s, p) => s + (p.amount ?? 0), 0);

  function choosePayCount(n: number) {
    setPayCount(n);
    if (n > 1) {
      const each = Math.floor(total / n);
      setSplit(Array.from({ length: n }, (_, i) => ({ method: (i === 0 ? "CASH" : i === 1 ? "TRANSFER" : "NEQUI") as PaymentMethod, amount: i === n - 1 ? total - each * (n - 1) : each })));
    }
  }
  function onPct(v: string) {
    const clean = v.replace(/[^\d.,]/g, "").replace(",", ".");
    setPct(clean);
    const n = Math.min(100, Number(clean) || 0);
    setDiscount(clean ? Math.round((subtotal * n) / 100) : null);
  }
  function onDiscount(v: number | null) {
    setDiscount(v);
    setPct(v && subtotal ? String(Math.round((v / subtotal) * 1000) / 10) : "");
  }
  const fail = (message: string, code: string | null = null) => setError({ message, code });

  async function submitQuote() {
    setBusy(true);
    const { data, error } = await send<{ id: string; number: number }>("POST", "/api/quotes", { clientId: clientId || null, items: o.lines, discount: disc, notes: notes || null, validUntil: validUntil || null });
    setBusy(false);
    if (error || !data) return fail(error ?? tCommon("error"));
    toast(t("toast.quoteCreated", { number: data.number }));
    router.push(`/cotizaciones/${data.id}`);
    router.refresh();
  }

  async function submit() {
    setError(null);
    if (quote) return submitQuote();
    if (total <= 0) return fail(o.mode === "free" ? t("errors.enterValue") : t("errors.totalPositive"));
    if (status === "CREDIT" && !clientId) return fail(t("errors.selectDebtor"));
    if (status === "PAID" && payCount > 1 && splitSum !== total) return fail(t("errors.paymentsMismatch", { sum: fmt.cop(splitSum), total: fmt.cop(total) }));

    clientRef.current ??= uuid();
    const body = {
      clientRef: clientRef.current,
      mode: o.mode === "free" ? "free" : "products",
      date,
      status,
      items: o.mode === "free" ? [] : o.lines,
      amount: o.mode === "free" ? freeAmount : null,
      discount: disc,
      payments: status === "PAID" ? (payCount > 1 ? split.map((s) => ({ method: s.method, amount: s.amount ?? 0 })) : [{ method, amount: total }]) : undefined,
      clientId: clientId || null,
      dueDate: status === "CREDIT" && dueDate ? dueDate : null,
      description: description || null,
      notes: notes || null,
      quoteId: o.quoteId ?? null,
    };
    setBusy(true);
    const r = await submitOrQueue<{ id: string; number: number }>({ kind: "sale", url: "/api/sales", body, amount: total, businessId: session.business.id, userId: session.user.id, fallbackError: tCommon("error") });
    setBusy(false);
    if ("queued" in r) {
      toast(t("outbox.savedOffline"));
      return o.onQueued();
    }
    if ("error" in r) return fail(r.error, r.code);
    toast(t("toast.saleCreated", { number: r.data.number, amount: fmt.cop(total) }));
    router.push(status === "CREDIT" ? `/deudas/cobrar/${clientId}` : `/balance?periodo=dia&fecha=${date}`);
    router.refresh();
  }

  return {
    quote, today, status, setStatus, date, setDate, dueDate, setDueDate, payCount, choosePayCount, method, setMethod, split, setSplit, splitSum,
    discount, onDiscount, pct, onPct, clientId, setClientId, freeAmount, setFreeAmount, description, setDescription, notes, setNotes,
    validUntil, setValidUntil, error, busy, subtotal, disc, total, submit,
  };
}
export type CheckoutApi = ReturnType<typeof useCheckout>;
