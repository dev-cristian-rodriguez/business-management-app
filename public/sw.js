/* Business Management service worker.
 * - Static build assets (/_next/static, icons, fonts): cache-first (they're content-hashed).
 * - Page navigations: network-first; offline → cached /offline.html.
 * - API calls and everything else: always network (financial data must never be stale).
 */
// Bump on every change to this file: the new worker deletes caches of older versions.
const VERSION = "bm-v3";
const STATIC = `${VERSION}-static`;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const stale = (await caches.keys()).filter((k) => !k.startsWith(VERSION));
      await Promise.all(stale.map((k) => caches.delete(k)));
      await self.clients.claim();
      // Upgrading from an older version: open tabs are still running JS/CSS from the old cache,
      // which no longer matches the server's HTML. Reload them so they pick up the new assets.
      if (stale.length) {
        const tabs = await self.clients.matchAll({ type: "window" });
        await Promise.all(tabs.map((tab) => tab.navigate(tab.url).catch(() => {})));
      }
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  // Cache-first is safe only because production asset URLs are content-hashed. The worker is never
  // registered in development (ServiceWorkerRegister removes a leftover one there).
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
  }
});
