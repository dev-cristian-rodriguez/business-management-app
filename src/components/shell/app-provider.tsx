"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { AppContext } from "@/server/auth";
import type { Lookups } from "@/server/queries";
import { SaleChooser } from "./sale-chooser";
import { cn } from "../ui/core";

type Ctx = {
  session: AppContext;
  lookups: Lookups;
  today: string;
  toast: (message: string, tone?: "success" | "error") => void;
  openSaleChooser: (opts?: { clientId?: string; debt?: boolean }) => void;
};
const C = createContext<Ctx | null>(null);

export function useApp() {
  const v = useContext(C);
  if (!v) throw new Error("useApp must be used inside <AppProvider>");
  return v;
}

export function AppProvider({ session, lookups, today, children }: { session: AppContext; lookups: Lookups; today: string; children: ReactNode }) {
  const [toastState, setToast] = useState<{ message: string; tone: "success" | "error"; key: number } | null>(null);
  const [chooser, setChooser] = useState<{ clientId?: string; debt?: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((message: string, tone: "success" | "error" = "success") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, tone, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const value = useMemo<Ctx>(() => ({ session, lookups, today, toast, openSaleChooser: (o = {}) => setChooser(o) }), [session, lookups, today, toast]);

  return (
    <C.Provider value={value}>
      {children}
      <SaleChooser open={chooser !== null} opts={chooser ?? {}} onClose={() => setChooser(null)} />
      {toastState ? (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex justify-center px-4 print:hidden">
          <div
            key={toastState.key}
            role="status"
            className={cn("flex animate-pop items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-float", toastState.tone === "success" ? "bg-ink" : "bg-expense")}
          >
            {toastState.tone === "success" ? <CheckCircle2 size={18} className="text-emerald-300" /> : <XCircle size={18} />}
            {toastState.message}
          </div>
        </div>
      ) : null}
    </C.Provider>
  );
}
