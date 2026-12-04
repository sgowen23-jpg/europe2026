// Service worker for the Hatzing Games app (scope: /games/).
// Separate from the itinerary app's worker so the games install and run as their own app.
const CACHE = 'hatzing-games-v13';
const RUNTIME = CACHE + '-runtime';
const ASSETS = [
  "./",
  "./index.html",
  "./chess.html",
  "./rummy.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
  "./favicon-32.png",
  "./cards/10C.svg",
  "./cards/10D.svg",
  "./cards/10H.svg",
  "./cards/10S.svg",
  "./cards/2C.svg",
  "./cards/2D.svg",
  "./cards/2H.svg",
  "./cards/2S.svg",
  "./cards/3C.svg",
  "./cards/3D.svg",
  "./cards/3H.svg",
  "./cards/3S.svg",
  "./cards/4C.svg",
  "./cards/4D.svg",
  "./cards/4H.svg",
  "./cards/4S.svg",
  "./cards/5C.svg",
  "./cards/5D.svg",
  "./cards/5H.svg",
  "./cards/5S.svg",
  "./cards/6C.svg",
  "./cards/6D.svg",
  "./cards/6H.svg",
  "./cards/6S.svg",
  "./cards/7C.svg",
  "./cards/7D.svg",
  "./cards/7H.svg",
  "./cards/7S.svg",
  "./cards/8C.svg",
  "./cards/8D.svg",
  "./cards/8H.svg",
  "./cards/8S.svg",
  "./cards/9C.svg",
  "./cards/9D.svg",
  "./cards/9H.svg",
  "./cards/9S.svg",
  "./cards/AC.svg",
  "./cards/AD.svg",
  "./cards/AH.svg",
  "./cards/AS.svg",
  "./cards/JC.svg",
  "./cards/JD.svg",
  "./cards/JH.svg",
  "./cards/JK.svg",
  "./cards/JS.svg",
  "./cards/KC.svg",
  "./cards/KD.svg",
  "./cards/KH.svg",
  "./cards/KS.svg",
  "./cards/QC.svg",
  "./cards/QD.svg",
  "./cards/QH.svg",
  "./cards/QS.svg",
  "./cards/back.svg"
];
const RUNTIME_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k.startsWith('hatzing-games-') && k !== CACHE && k !== RUNTIME).map((k) => caches.delete(k))
  )));
  self.clients.claim();
});

// Pages: network-first (so updates arrive), cached copy when offline.
async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([
      fetch(req, { cache: 'no-store' }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))
    ]);
    cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html')) || Response.error();
  }
}
// Cards, icons, fonts: cache-first.
async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  try { const res = await fetch(req); if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; }
  catch { return Response.error(); }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req)); return; }
  if (RUNTIME_HOSTS.includes(url.hostname)) { e.respondWith(cacheFirst(req, RUNTIME)); return; }
  if (url.origin === location.origin) e.respondWith(cacheFirst(req, CACHE));
});
