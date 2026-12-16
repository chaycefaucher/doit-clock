const CACHE_NAME = "mingdong-focus-pwa-v0.9.6";
const CORE_ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./apple-touch-icon.png", "./icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const fresh = (url) => new Request(new URL(url, self.registration.scope), { cache: "reload" });
    await cache.addAll(CORE_ASSETS.map(fresh));
    // Cache Vite's hashed entry points before replacing the previous offline build.
    const html = await (await cache.match("./index.html")).text();
    const assets = Array.from(html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g), (match) => fresh(match[1]));
    if (!assets.some((asset) => asset.url.endsWith(".js"))) throw new Error("Missing PWA bundle");
    await cache.addAll(assets);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("mingdong-focus-pwa-") && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const scope = self.registration.scope;
  if (req.method !== "GET" || !req.url.startsWith(scope) || req.headers.has("range")) return;
  const path = req.url.slice(scope.length).split("?")[0];
  if (path && !path.startsWith("assets/") && !CORE_ASSETS.includes("./" + path)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    const res = await fetch(req);
    if (res.status === 200 && res.type === "basic") {
      await cache.put(req, res.clone()).catch(() => {});
    }
    return res;
  })());
});
