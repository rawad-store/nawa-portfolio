/* بصيرة PWA — Service Worker (Network-first for shell, resilient offline + CDN cache) */
const CACHE_NAME = 'basira-egx-shell-v15';
const BASE_URL = new URL('./', self.location.href);
const SHELL_URLS = ['./', './index.html', './manifest.webmanifest'].map(p => new URL(p, BASE_URL).href);
const CDN_URLS = ['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'];
const MAX_ENTRIES = 45;

async function trimCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_ENTRIES) return;
  const keep = new Set([...SHELL_URLS, ...CDN_URLS]);
  const removable = keys.filter(k => !keep.has(k.url));
  const excess = keys.length - MAX_ENTRIES;
  for (let i = 0; i < Math.min(excess, removable.length); i++) {
    await cache.delete(removable[i]);
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled([...SHELL_URLS, ...CDN_URLS].map(u => cache.add(u)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (CDN_URLS.includes(url.href)) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      }))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(async c => {
            await c.put(req, copy);
            await trimCache(c);
          });
        }
        return res;
      })
      .catch(() => caches.match(req).then(cached => cached || caches.match(new URL('./index.html', BASE_URL).href)))
  );
});