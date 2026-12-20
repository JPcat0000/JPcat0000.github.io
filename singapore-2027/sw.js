const CACHE_NAME = "sg2027-te-v37-2";
const TILE_CACHE = "sg2027-tiles-v1";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];
const CDN_PRECACHE = [
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(PRECACHE_URLS);
      // Pre-cache Leaflet CDN on Visit #1 so airplane mode works even without a 2nd reload!
      await Promise.all(CDN_PRECACHE.map(u =>
        fetch(u, {mode: "cors"}).then(r => { if (r && r.ok) return cache.put(u, r); }).catch(() => {})
      ));
    }).then(() => self.skipWaiting())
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

  // 1. Offline street map tiles (OneMap / Esri): cache-first for instant airplane-mode maps
  if (url.hostname === "www.onemap.gov.sg" || url.hostname === "server.arcgisonline.com") {
    event.respondWith(
      caches.open(TILE_CACHE).then(cache =>
        cache.match(req, {ignoreVary: true}).then(hit => {
          if (hit) return hit;
          return fetch(req).then(resp => {
            if (resp && (resp.status === 200 || resp.type === "opaque")) {
              cache.put(req, resp.clone());
            }
            return resp;
          }).catch(() => new Response("", {status: 504}));
        })
      )
    );
    return;
  }

  // 2. Leaflet CDN assets: cache-first so map engine works 100% offline
  if (url.hostname === "unpkg.com") {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(req, {ignoreVary: true}).then(hit => {
          if (hit) return hit;
          return fetch(req).then(resp => {
            if (resp && (resp.status === 200 || resp.type === "opaque")) {
              cache.put(req, resp.clone());
            }
            return resp;
          });
        })
      )
    );
    return;
  }

  // 3. Same-origin app shell: network-first with instant cache fallback
  if (url.origin === self.location.origin) {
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
  }
});
