const SHELL_CACHE = "alint-shell-v1";
const ASSET_CACHE = "alint-assets-v1";
const CACHE_PREFIX = "alint-";
const SHELL_URLS = [
  "/",
  "/index.html",
  "/offline.html",
  "/manifest.webmanifest",
  "/.vite/manifest.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_URLS);

    const manifestResponse = await fetch("/.vite/manifest.json");
    if (!manifestResponse.ok) {
      throw new Error("Gagal memuat daftar aset build ALINT.");
    }

    const buildManifest = await manifestResponse.json();
    const assetUrls = new Set();
    Object.values(buildManifest).forEach((entry) => {
      [entry.file, ...(entry.css || []), ...(entry.assets || [])]
        .filter(Boolean)
        .forEach((path) => assetUrls.add(`/${path.replace(/^\/+/, "")}`));
    });

    if (assetUrls.size) {
      await cache.addAll([...assetUrls]);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(
      cacheNames
        .filter((name) => name.startsWith(CACHE_PREFIX)
          && name !== SHELL_CACHE
          && name !== ASSET_CACHE)
        .map((name) => caches.delete(name)),
    );
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request).catch(() => new Response(
      JSON.stringify({
        success: false,
        message: "Anda sedang offline. Permintaan API tidak dapat diproses.",
      }),
      {
        status: 503,
        headers: { "Content-Type": "application/json" },
      },
    )));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.headers.get("content-type")?.includes("text/html")) {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put("/index.html", response.clone());
        }
        return response;
      } catch {
        return (await caches.match("/index.html"))
          || (await caches.match("/offline.html"));
      }
    })());
    return;
  }

  const isStaticAsset = url.pathname.startsWith("/assets/")
    || url.pathname.startsWith("/icons/")
    || url.pathname === "/manifest.webmanifest"
    || url.pathname === "/.vite/manifest.json"
    || request.destination === "script"
    || request.destination === "style"
    || request.destination === "font"
    || request.destination === "image";
  if (!isStaticAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(ASSET_CACHE);
    const cachedResponse = await caches.match(request)
      || await caches.match(request, { cacheName: SHELL_CACHE });
    const refresh = fetch(request).then(async (response) => {
      if (response.ok) {
        await cache.put(request, response.clone());
      }
      return response;
    });

    if (cachedResponse) {
      event.waitUntil(refresh.catch(() => undefined));
      return cachedResponse;
    }
    return refresh;
  })());
});
