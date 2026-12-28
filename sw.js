const CACHE_NAME = "alcala-fiesta-v2.5.1";
const STATIC_ASSETS = [
  "./",
  "./apk.html",
  "./manifest.json",
  "./icono-192.png",
  "./icono-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Nunca cachear stream, metadatos en vivo, oyentes ni publicidad
  if (
    url.hostname.includes("stream.alcalafiesta.com") ||
    url.pathname.endsWith("status-json.xsl") ||
    url.pathname.endsWith("radio.mp3") ||
    url.pathname.endsWith("oyente.php") ||
    url.pathname.endsWith("publicidad.json")
  ) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  // HTML / manifest: red primero para tomar cambios rápido
  if (req.mode === "navigate" || url.pathname.endsWith("manifest.json")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("./apk.html")))
    );
    return;
  }

  // Estáticos: caché primero, luego red (con fallback para imágenes)
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res && res.status === 200 && req.url.startsWith("http")) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => {
          if (req.destination === "image") {
            return caches.match("./icono-512.png");
          }
        });
    })
  );
});
