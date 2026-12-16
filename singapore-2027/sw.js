const CACHE_NAME = "sg2027-atlas-v4";
const TILE_CACHE = "sg2027-tiles-v2";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./atlas.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

const EXTERNAL_ASSET_HOSTS = new Set(["unpkg.com"]);
const TILE_HOSTS = new Set(["www.onemap.gov.sg", "server.arcgisonline.com"]);

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME && k !== TILE_CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // 1. Map tiles (OneMap & Esri): Cache-First for instant offline/NYE performance
  if (TILE_HOSTS.has(url.hostname)) {
    event.respondWith(
      caches.open(TILE_CACHE).then(cache =>
        cache.match(req).then(hit => {
          if (hit) return hit;
          return fetch(req).then(resp => {
            if (resp && (resp.ok || resp.type === "opaque")) {
              cache.put(req, resp.clone());
            }
            return resp;
          }).catch(() => hit);
        })
      )
    );
    return;
  }

  // 2. Leaflet CDN assets: Cache-First with network populate
  if (EXTERNAL_ASSET_HOSTS.has(url.hostname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(req).then(hit => {
          if (hit) return hit;
          return fetch(req).then(resp => {
            if (resp && (resp.ok || resp.type === "opaque")) {
              cache.put(req, resp.clone());
            }
            return resp;
          }).catch(() => hit);
        })
      )
    );
    return;
  }

  // 3. Same-origin app shell: Network-First for freshness, instant cache fallback offline
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then(resp => {
        if (resp && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return resp;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match("./index.html")))
  );
});
