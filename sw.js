/* بصيرة PWA — Service Worker (Network-first for app shell, Cache-first for pinned CDNs, resilient offline fallback) */
const CACHE_NAME = 'basira-egx-shell-v59';
const BASE_URL = new URL('./', self.location.href);
const SHELL_URLS = ['./', './index.html', './manifest.webmanifest'].map(p => new URL(p, BASE_URL).href);
const CDN_URLS = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'
];
const MAX_ENTRIES = 60;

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
    await cache.add(new URL('./index.html', BASE_URL).href);
    await Promise.allSettled([...SHELL_URLS, ...CDN_URLS].map(u => cache.add(u)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('basira-') && k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data && event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('basira-')).map(k => caches.delete(k)))));
  }
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.cache === 'no-store' || !req.url || !req.url.startsWith('http')) return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }

  // Cache-first for pinned CDN libraries & Google Fonts stylesheets
  if (CDN_URLS.includes(url.href) || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(async c => { await c.put(req, copy); await trimCache(c); });
        }
        return res;
      }).catch(() => cached || new Response('', { status: 503, statusText: 'Offline' })))
    );
    return;
  }

  // Only handle same-origin app shell & data JSON files; bypass external live APIs
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with clean offline fallback to index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(c => c || caches.match(new URL('./index.html', BASE_URL).href)).then(r => r || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })))
    );
    return;
  }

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
      .catch(() => caches.match(req).then(cached => cached || new Response('', { status: 503, statusText: 'Offline' })))
  );
});