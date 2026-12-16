/* بصيرة PWA — Service Worker v132 — مزامنة رأس المال والرسوم والتوزيعات، حاسبة تخفيف التركّز، شريط تحديث PWA وشارة الربط مع محفظتي
   Network-first for app shell, Stale-While-Revalidate for pinned CDNs, resilient offline fallback */
const CACHE_NAME = 'basira-egx-shell-v132-clean';
const BASE_URL = new URL('./', self.location.href);
const SCOPE_PATH = new URL(self.registration.scope).pathname;
const SHELL_PATHS = ['./', './index.html', './manifest.webmanifest'];
const SHELL_URLS = SHELL_PATHS.map((p) => new URL(p, BASE_URL).href);
const CDN_URLS = [
  'https://cdn.tailwindcss.com/3.4.17',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'
];
const MAX_ENTRIES = 70;

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

async function trimCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_ENTRIES) return;
  const keep = new Set([...SHELL_URLS, ...CDN_URLS]);
  const removable = keys.filter((k) => !keep.has(k.url));
  const excess = keys.length - MAX_ENTRIES;
  for (let i = 0; i < Math.min(excess, removable.length); i++) {
    await cache.delete(removable[i]);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled([
        ...SHELL_URLS.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => null)),
        ...CDN_URLS.map((u) => cache.add(new Request(u, { mode: 'cors' })).catch(() => null))
      ]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('basira-egx-shell-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isBasiraShell(req, url) {
  if (url.origin !== self.location.origin) return false;
  if (!url.pathname.startsWith(SCOPE_PATH)) return false;
  const decoded = decodeURIComponent(url.pathname);
  return req.mode === 'navigate' || url.pathname.endsWith('index.html') || decoded.endsWith('بصيرة.html');
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // App shell & navigation: Network-first with resilient cache fallback (scoped to Basira)
  if (isBasiraShell(req, url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && !res.headers.has('Content-Range')) {
            const copy = res.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((c) => c.put(req, copy).then(() => trimCache(c))).catch(() => {})
            );
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match('./index.html')) || (await caches.match('./')) || Response.error())
    );
    return;
  }

  // Pinned CDNs & Google Fonts: Stale-While-Revalidate for fast offline-ready loads
  if (CDN_URLS.includes(req.url) || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req).then((res) => {
          if (res && (res.status === 200 || res.type === 'opaque')) {
            event.waitUntil(cache.put(req, res.clone()).then(() => trimCache(cache)).catch(() => {}));
          }
          return res;
        }).catch(() => cached || Response.error());
        return cached || networkPromise;
      })
    );
    return;
  }

  // Same-origin static assets: Cache-first with network fallback
  if (url.origin === self.location.origin && url.pathname.startsWith(SCOPE_PATH)) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.status === 200 && !res.headers.has('Content-Range')) {
          const copy = res.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then((c) => c.put(req, copy).then(() => trimCache(c))).catch(() => {})
          );
        }
        return res;
      }).catch(() => Response.error()))
    );
  }
});