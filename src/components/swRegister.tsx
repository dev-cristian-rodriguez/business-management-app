"use client";

import { useEffect } from "react";

/**
 * Registers the service worker in production builds (installable PWA + offline page).
 * In development it removes any worker left by an earlier production run on the same origin:
 * dev serves changing files under stable /_next/static URLs, and a cache-first worker would keep
 * serving the old JS/CSS (stale UI and hydration mismatches).
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
      return;
    }
    void (async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      if (!regs.length) return;
      await Promise.all(regs.map((r) => r.unregister()));
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("bm-")).map((k) => caches.delete(k)));
      window.location.reload();
    })().catch(() => {});
  }, []);
  return null;
}
