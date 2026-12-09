/* BugTrack PWA service worker
 * Стратегии:
 *  - /api/*            : network-only (данные всегда свежие; офлайн -> понятная ошибка)
 *  - навигации (HTML)  : network-first, офлайн -> кэш -> /offline.html
 *  - статика (css/js/img/manifest): stale-while-revalidate
 */
const VERSION = "v1";
const STATIC_CACHE = `bt-static-${VERSION}`;
const PAGE_CACHE = `bt-pages-${VERSION}`;
const OFFLINE_URL = "/offline.html";

// Минимальный precache: офлайн-страница и ключевые ресурсы.
const PRECACHE = [
  OFFLINE_URL,
  "/site.css",
  "/mobile.css",
  "/mobile.js",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== STATIC_CACHE && k !== PAGE_CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // сеть без кэша

  // Навигация по страницам: сеть, при офладе — кэш или офлайн-страница
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(PAGE_CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          return cached || caches.match(OFFLINE_URL);
        })
    );
    return;
  }

  // Прочая статика: сначала кэш, обновление в фоне
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
