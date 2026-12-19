// Sam's lock: every page of this site is encrypted on the server (AES-256-GCM).
// This worker unlocks pages on this device only, after the password was entered on lock.html.
const ROOT = '/europe2026/';
const PUBLIC = new Set([".nojekyll", "apple-touch-icon.png", "favicon-32.png", "games/apple-touch-icon.png", "games/favicon-32.png", "games/icon-192-maskable.png", "games/icon-192.png", "games/icon-512-maskable.png", "games/icon-512.png", "games/manifest.webmanifest", "games/sw.js", "icon-192-maskable.png", "icon-192.png", "icon-512-maskable.png", "icon-512.png", "lock.html", "lock.json", "manifest.webmanifest", "robots.txt", "service-worker.js"]);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  ico: 'image/x-icon', webmanifest: 'application/manifest+json', woff2: 'font/woff2', mp3: 'audio/mpeg', txt: 'text/plain', md: 'text/plain' };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.map(x => caches.delete(x)))).then(() => self.clients.claim())));

const IDLE_MS = 10 * 60 * 1000; // with a pattern set, ask for it again after 10 minutes away

function store(fn) {
  return new Promise(res => {
    const r = indexedDB.open('sam-shell', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('k');
    r.onerror = () => res(null);
    r.onsuccess = () => fn(r.result.transaction('k', 'readwrite').objectStore('k'), res);
  });
}
const sget = (s, name) => new Promise(res => { const g = s.get(name); g.onsuccess = () => res(g.result); g.onerror = () => res(null); });

function getKey(navigate) {
  return store(async (s, res) => {
    const [ck, pat, at] = [await sget(s, 'ck'), await sget(s, 'pat'), await sget(s, 'at')];
    if (!ck) return res(null);
    if (pat && Date.now() - (at || 0) > IDLE_MS) { s.delete('ck'); return res(null); }
    if (navigate || Date.now() - (at || 0) > 30000) s.put(Date.now(), 'at');
    res(ck);
  });
}

async function idFor(path) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(path));
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}

function toLock(url) {
  return Response.redirect(ROOT + 'lock.html?next=' + encodeURIComponent(url.pathname + url.search + url.hash), 302);
}

async function serve(req, url) {
  let path = decodeURIComponent(url.pathname.slice(ROOT.length));
  if (path === '' || path.endsWith('/')) path += 'index.html';
  const key = await getKey(req.mode === 'navigate');
  if (!key) return req.mode === 'navigate' ? toLock(url) : new Response('Locked', { status: 403 });
  const r = await fetch(ROOT + 'enc/' + (await idFor(path)) + '.bin', { cache: 'no-cache' });
  if (!r.ok) {
    if (!/\.[a-z0-9]+$/i.test(path)) return Response.redirect(url.pathname + '/', 302);
    return new Response('Not found', { status: 404 });
  }
  const buf = await r.arrayBuffer();
  let plain;
  try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12)); }
  catch { return req.mode === 'navigate' ? Response.redirect(ROOT + 'lock.html?relock=1', 302) : new Response('Locked', { status: 403 }); }
  const ext = (path.split('.').pop() || '').toLowerCase();
  return new Response(plain, { headers: { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store' } });
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET' || !url.pathname.startsWith(ROOT)) return;
  const rel = decodeURIComponent(url.pathname.slice(ROOT.length));
  if (PUBLIC.has(rel) || rel.startsWith('enc/')) return;
  e.respondWith(serve(e.request, url));
});
