// HopeCare Apotek — Lightweight pass-through Service Worker (v2)
// Enables standalone PWA installability without interfering with navigations, redirects, or real-time Supabase/API data.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

const BYPASS_PREFIXES = [
  "/api/",
  "/auth/",
  "/_next/",
  "/admin",
  "/staff",
  "/owner",
  "/log-keamanan",
  "/checkout",
  "/login",
  "/register",
  "/profile",
];

const STATIC_ASSET_PATTERN = /\.(?:webp|svg|ico|woff2)$/i;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // Never intercept non-GET, page navigations, or manual/error redirect requests (prevents ERR_FAILED -2 on 307 redirects)
  if (req.method !== "GET" || req.mode === "navigate" || req.redirect !== "follow") {
    return;
  }

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Never intercept cross-origin streams (Supabase), internal routes, or HTML/API routes
  if (url.origin !== self.location.origin) return;
  if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
  if (!STATIC_ASSET_PATTERN.test(url.pathname)) return;

  event.respondWith(fetch(req));
});
