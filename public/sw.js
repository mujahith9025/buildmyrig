// BuildMyRig privacy-preserving Service Worker
// Caches ONLY non-sensitive static assets and the /offline recovery shell.
// Private customer, shop, admin, API, and Supabase routes ALWAYS bypass cache.

const STATIC_CACHE = "buildmyrig-static-v1";
const STATIC_ASSETS = ["/offline", "/favicon.svg", "/icon-192.svg", "/icon-512.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

function isPrivateOrDynamicPath(url) {
  if (url.origin !== self.location.origin) return true;
  const path = url.pathname;
  return (
    path.startsWith("/api/") ||
    path.startsWith("/admin") ||
    path.startsWith("/shop") ||
    path.startsWith("/my-builds") ||
    path.startsWith("/my-enquiries") ||
    path.startsWith("/account") ||
    path.startsWith("/notifications") ||
    path.startsWith("/auth/")
  );
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (isPrivateOrDynamicPath(url)) {
    return;
  }

  // Serve cached static icon/shell assets only; HTML navigations always go network-first
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request)),
    );
    return;
  }

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline")),
    );
  }
});
