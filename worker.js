/* Cloudflare Worker: وسيط جلب محدود لتطبيقات «نواة» و«بصيرة» و«محفظتي».
   الاستخدام:  https://YOUR-WORKER.workers.dev/?url=<رابط مُرمَّز>   (نفس الواجهة السابقة، لا تغيير في التطبيقات)

   الحماية:
   - قائمة بيضاء للمضيفات (https فقط، بلا منفذ مخصص ولا بيانات دخول في الرابط).
   - CORS مقيّد بأصل تطبيقاتك فقط (ORIGINS)؛ أي موقع آخر يتلقى 403.
   - إعادة التوجيه تُتبع يدويًا وكل وجهة تُفحص مقابل القائمة البيضاء.
   - مهلة للطلب وسقف لحجم الرد.
   - تخزين مؤقت حسب المضيف: قصير لمضيفات الأسعار وأطول للأخبار، مع عدم تخزين أخطاء المصدر (4xx/5xx). */

const ALLOW = new Set([
  // الأخبار وحركة المستثمرين
  'youm7.com', 'www.youm7.com',
  'egx.com.eg', 'www.egx.com.eg',
  'mubasher.info', 'www.mubasher.info',
  'hapijournal.com', 'www.hapijournal.com',
  // الأسعار
  'query1.finance.yahoo.com', 'query2.finance.yahoo.com',
]);

// أصول التطبيقات المسموح لها باستخدام الوسيط من المتصفح (بلا شرطة مائلة في النهاية)
const ORIGINS = new Set([
  'https://rawad-store.github.io',
]);

// مضيفات الأسعار: تخزين قصير حتى لا تتأخر الأسعار
const SHORT_TTL_HOSTS = new Set(['query1.finance.yahoo.com', 'query2.finance.yahoo.com']);
const TTL_SHORT = 30;    // ثانية
const TTL_DEFAULT = 600; // 10 دقائق للأخبار وصفحات حركة المستثمرين

const MAX_BYTES = 2 * 1024 * 1024; // سقف حجم الرد
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;
const UPSTREAM_HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; NawaBot/1.0)', 'Accept-Language': 'ar,en;q=0.8' };

function corsFor(request) {
  const origin = request.headers.get('Origin');
  // طلب من أصل غير مسموح: لا ترويسات CORS ويُرفض
  if (origin && !ORIGINS.has(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin || [...ORIGINS][0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function isAllowedUrl(u) {
  return u.protocol === 'https:' && !u.username && !u.password &&
    (u.port === '' || u.port === '443') && ALLOW.has(u.hostname);
}

function reply(body, status, cors, extra) {
  return new Response(body, { status, headers: Object.assign({ 'X-Content-Type-Options': 'nosniff' }, cors, extra || {}) });
}

// يجلب الرابط ويتبع إعادة التوجيه يدويًا بشرط بقاء كل وجهة داخل القائمة البيضاء
async function fetchAllowed(start, ttl) {
  let current = start;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const r = await fetch(current.toString(), {
      headers: UPSTREAM_HEADERS,
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cf: { cacheTtlByStatus: { '200-299': ttl, '400-599': 0 } },
    });
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get('Location');
      if (!loc) return r;
      let next;
      try { next = new URL(loc, current); } catch (e) { return null; }
      if (!isAllowedUrl(next)) return null;
      current = next;
      continue;
    }
    return r;
  }
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsFor(request);
    if (cors === null) return new Response('origin not allowed', { status: 403 });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return reply('Method not allowed', 405, cors);

    let u;
    try { u = new URL(new URL(request.url).searchParams.get('url')); } catch (e) { return reply('bad url', 400, cors); }
    if (!isAllowedUrl(u)) return reply('host not allowed', 403, cors);
    u.hash = '';

    const ttl = SHORT_TTL_HOSTS.has(u.hostname) ? TTL_SHORT : TTL_DEFAULT;
    const cache = caches.default;
    const key = new Request(u.toString(), { method: 'GET' });

    const hit = await cache.match(key);
    if (hit) {
      const out = new Response(hit.body, hit);
      Object.entries(cors).forEach(([k, v]) => out.headers.set(k, v));
      out.headers.set('X-Proxy-Cache', 'HIT');
      return out;
    }

    let up;
    try { up = await fetchAllowed(u, ttl); } catch (e) { return reply('upstream timeout or error', 504, cors); }
    if (!up) return reply('redirect target not allowed', 502, cors);

    const declared = Number(up.headers.get('Content-Length') || 0);
    if (declared > MAX_BYTES) return reply('response too large', 502, cors);
    let buf;
    try { buf = await up.arrayBuffer(); } catch (e) { return reply('upstream read error', 502, cors); }
    if (buf.byteLength > MAX_BYTES) return reply('response too large', 502, cors);

    const type = up.headers.get('Content-Type') || 'text/html; charset=utf-8';
    if (up.ok) {
      const toCache = new Response(buf, { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=' + ttl } });
      ctx.waitUntil(cache.put(key, toCache));
    }
    return reply(buf, up.status, cors, {
      'Content-Type': type,
      'Cache-Control': up.ok ? 'public, max-age=' + ttl : 'no-store',
      'X-Proxy-Cache': 'MISS',
    });
  },
};
