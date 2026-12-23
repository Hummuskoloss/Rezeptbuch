// Rezeptbuch: offline support. Network first, so new recipes show up at once; the cache answers when offline
// or when the connection takes longer than WAIT.
const CACHE = 'rezeptbuch-v5';
const SHELL = [
  './', './index.html', './rezepte.json', './ideen.json', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/icon.svg',
  './fonts/kalam-700.woff2', './fonts/figtree-400.woff2', './fonts/figtree-500.woff2', './fonts/figtree-600.woff2', './fonts/figtree-700.woff2',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const WAIT = 2500;
let slowUntil = 0; // after one timeout, answer from the cache right away for a while

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  const fromCache = () => caches.open(CACHE)
    .then(cache => cache.match(req, { ignoreSearch: true }).then(hit => hit || (req.mode === 'navigate' ? cache.match('./index.html') : undefined)));
  const fromNet = fetch(req).then(res => {
    if (!res.ok) return res;
    const copy = res.clone();
    return caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {}).then(() => res);
  });
  event.waitUntil(fromNet.catch(() => {}));

  event.respondWith((async () => {
    const wait = Date.now() < slowUntil ? 0 : WAIT;
    let timer;
    const late = new Promise(done => { timer = setTimeout(() => done('late'), wait); });
    const first = await Promise.race([fromNet.catch(() => 'failed'), late]);
    clearTimeout(timer);
    if (first !== 'late' && first !== 'failed' && first.ok) { return first; }
    if (first === 'late') slowUntil = Date.now() + 30000;
    const hit = await fromCache();
    if (hit) return hit;
    return first === 'late' || first === 'failed' ? fromNet.catch(() => Response.error()) : first;
  })());
});
