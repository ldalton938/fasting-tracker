/* Offline support. App files: network first (so updates arrive), cache as fallback.
   GitHub API calls are never cached. */
const CACHE = 'fasting-v12';
// Keep the ?v= numbers in step with index.html; bump both (and CACHE) on every release.
const ASSETS = ['./', './index.html', './style.css?v=12', './habits-core.js?v=12', './app.js?v=12', './vendor/qrcode.js?v=12', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/badge-96.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
/* App files: network first, always revalidated (GitHub Pages lets browsers cache for 10 minutes,
   which could pair a new page with old code). Cache is the offline fallback. GitHub API calls are never cached. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const network = fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })).then(res => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    const timeout = new Promise(r => setTimeout(r, 4000));
    try {
      const res = await Promise.race([network, timeout]);
      if (res) return res;
    } catch { /* offline: fall through to cache */ }
    const cached = await cache.match(req) || await cache.match(req, { ignoreSearch: true })
      || (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    return cached || network;
  })());
});
