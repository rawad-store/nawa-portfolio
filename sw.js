/* بصيرة — البورصة المصرية — Service Worker v292
 * استراتيجية العمل:
 *  - الصفحات (HTML): الشبكة أولاً مع مهلة قصيرة ثم النسخة المحفوظة عند انقطاع الاتصال.
 *  - الملفات الثابتة المحلية (CSS/JS/أيقونات): من الذاكرة فوراً مع تحديثها في الخلفية.
 *  - خطوط ومكتبات CDN المعتمدة: من الذاكرة أولاً.
 *  - أي واجهات بيانات خارجية (أسعار، ذهب، تضخم، وكلاء) لا تمر عبر هذا الملف إطلاقاً.
 * رسائل الصفحات: SKIP_WAITING و GET_VERSION. رسائل للصفحات: SW_UPDATE_DOWNLOADING, SW_UPDATE_READY,
 * SW_ACTIVATED, SW_SHELL_REFRESHED, SW_VERSION.
 */
'use strict';
const VERSION = 'v292';
const CACHE = 'basira-egx-shell-v292';
const PREFIX = 'basira-egx-shell-';
const LABEL = VERSION;
const SHELL = ["stable-render.js","polish.css",
  "./",
  "./index.html",
  "./basira-styles.css",
  "./tailwind.min.css",
  "./shared-format.js",
  "./app.js",
  "./sync.js",
  "./backups.js",
  "./flows.js",
  "./alerts.js",
  "./vendor-chart.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];
const CDN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
const NAV_TIMEOUT_MS = 4000;
let lastRefreshNote = 0;
function abs(u) { return new URL(u, self.location.href).href; }
function normNavReq(req) { try { const u = new URL(req.url); u.search = ''; u.hash = ''; return u.href; } catch (_) { return req.url; } }

function broadcast(type, extra) {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    list.forEach(function (c) { try { c.postMessage(Object.assign({ type: type, version: LABEL }, extra || {})); } catch (_) {} });
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    const isUpdate = (await caches.keys()).some(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; });
    if (isUpdate) await broadcast('SW_UPDATE_DOWNLOADING');
    const cache = await caches.open(CACHE);
    const results = await Promise.allSettled(SHELL.map(function (u) {
      return fetch(new Request(abs(u), { cache: 'reload' })).then(function (r) {
        if (!r || !r.ok) throw new Error(u + ' ' + (r && r.status));
        return cache.put(abs(u), r);
      });
    }));
    const failed = [];
    for (let i = 0; i < results.length; i++) {
      if (results[i].status === 'rejected') failed.push(SHELL[i]);
    }
    const criticalFailed = failed.filter(function (u) { return /\.(html|css|js)$/.test(u) || u === './'; });
    if (isUpdate) {
      if (criticalFailed.length === 0) {
        await broadcast('SW_UPDATE_READY', failed.length ? { warnings: failed } : undefined);
      } else {
        await broadcast('SW_UPDATE_PARTIAL', { failed: criticalFailed });
        throw new Error('Critical shell update failed: ' + criticalFailed.join(', '));
      }
    }
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    const old = keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; });
    await Promise.all(old.map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
    if (old.length) await broadcast('SW_ACTIVATED');
  })());
});

self.addEventListener('message', function (event) {
  const d = event.data || {};
  if (d.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (d.type === 'GET_VERSION' && event.source && event.source.postMessage) {
    event.source.postMessage({ type: 'SW_VERSION', version: LABEL, cache: CACHE });
  }
});

function sig(res) {
  return (res.headers.get('etag') || '') + '|' + (res.headers.get('last-modified') || '') + '|' + (res.headers.get('content-length') || '');
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const ctrl = new AbortController();
  const timer = setTimeout(function () { ctrl.abort(); }, NAV_TIMEOUT_MS);
  try {
    const res = await fetch(request, { signal: ctrl.signal });
    if (res && res.ok) {
      cache.put(normNavReq(request), res.clone()).catch(function () {});
      return res;
    }
    const stale = await cache.match(request, { ignoreSearch: true });
    if (stale) return stale;
    return res;
  } catch (_) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    const home = await cache.match(abs('./index.html')) || await cache.match(abs('./'));
    if (home) return home;
    return new Response('<!doctype html><meta charset="utf-8"><title>غير متصل</title><body dir="rtl" style="font-family:sans-serif;padding:2rem">لا يوجد اتصال بالإنترنت ولا نسخة محفوظة بعد. افتح التطبيق مرة واحدة أثناء الاتصال.</body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  } finally {
    clearTimeout(timer);
  }
}

async function networkFirstAsset(request) {
  const cache = await caches.open(CACHE);
  const ctrl = new AbortController();
  const timer = setTimeout(function () { ctrl.abort(); }, 3000);
  try {
    const res = await fetch(request, { signal: ctrl.signal });
    if (res && res.ok) {
      const cleanUrl = request.url.split('#')[0].split('?')[0];
      cache.put(cleanUrl, res.clone()).catch(function () {});
      return res;
    }
    const stale = await cache.match(request, { ignoreSearch: true });
    if (stale) return stale;
    return res;
  } catch (_) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    return Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  const refresh = fetch(request).then(function (res) {
    if (res && res.ok) {
      const changed = hit && sig(hit) !== sig(res);
      cache.put(request.url.split('#')[0].split('?')[0], res.clone()).catch(function () {});
      if (changed && Date.now() - lastRefreshNote > 30000) { lastRefreshNote = Date.now(); broadcast('SW_SHELL_REFRESHED'); }
    }
    return res;
  }).catch(function () { return null; });
  if (hit) { event.waitUntil(refresh); return hit; }
  return (await refresh) || Response.error();
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const res = await fetch(request);
    if (res && (res.ok || res.type === 'opaque')) cache.put(request, res.clone()).catch(function () {});
    return res;
  } catch (_) {
    return Response.error();
  }
}

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (!/^https?:\/\//i.test(req.url)) return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.endsWith('/sw.js')) return;
    if (req.mode === 'navigate' || /\.html?$/.test(url.pathname) || url.pathname.endsWith('/')) { event.respondWith(networkFirst(req)); return; }
    if (/\.(js|css)$/i.test(url.pathname) && !/(?:vendor-chart\.js|tailwind\.min\.css)$/i.test(url.pathname)) {
      event.respondWith(networkFirstAsset(req));
      return;
    }
    event.respondWith(staleWhileRevalidate(req, event));
    return;
  }
  if (CDN_HOSTS.indexOf(url.hostname) !== -1) event.respondWith(cacheFirst(req));
});
