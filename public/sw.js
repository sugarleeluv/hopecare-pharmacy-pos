// HopeCare Apotek — Minimal Service Worker (v3)
// No fetch interception: eliminates ERR_FAILED (-2) on HTTP redirects while keeping PWA installability intact.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
