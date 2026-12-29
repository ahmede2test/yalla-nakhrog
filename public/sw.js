// Offline-first support: الصفحة اللي اتفتحت آخر مرة بتتخزن، فلما النت يقطع
// التطبيق يفتح على آخر نسخة بدل شاشة سودا أو 404.
const CACHE = 'yalla-offline-v7';
const ASSET_CACHE = 'yalla-assets-v2';
const DOC_CACHE = 'yalla-docs-v2';
const CACHEABLE = /^\/(_next\/static|brand|pwa|images|fonts)\//;
const MAX_DOCS = 120;
const API_CACHE = 'yalla-api-v1';
// كل صفحات التطبيق الرئيسية — بتتحمّل في الخلفية أول ما البرنامج يفتح،
// فلو النت قطع بعدها كل حاجة موجودة على الجهاز.
const APP_ROUTES = ['/', '/explore', '/catalog', '/recommendations', '/favorites', '/owner', '/owner/menu', '/owner/bookings', '/account', '/about', '/guide', '/terms', '/offline.html'];

async function precacheRoutes() {
  const cache = await caches.open(DOC_CACHE);
  await Promise.all(APP_ROUTES.map(async (route) => {
    try {
      const res = await fetch(route, {cache: 'reload'});
      if (res.ok) await cache.put(route, res.clone());
    } catch {}
  }));
  await trimDocs(cache);
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'precache') {
    event.waitUntil(precacheRoutes());
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add('/offline.html')).catch(() => {}).then(() => self.skipWaiting()).then(() => precacheRoutes().catch(() => {})));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('yalla-offline-') && k !== CACHE) || (k.startsWith('yalla-assets-') && k !== ASSET_CACHE) || (k.startsWith('yalla-api-') && k !== API_CACHE)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trimDocs(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_DOCS) return;
  await Promise.all(keys.slice(0, keys.length - MAX_DOCS).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin && CACHEABLE.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const hit = await cache.match(request);
      if (hit) return hit;
      try {
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone());
        return res;
      } catch {
        return hit || Response.error();
      }
    })());
    return;
  }

  // بيانات الـ API (أماكن، منيو، صور…) بتتخزن كمان عشان الصفحات تفضل فيها محتواها
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) {
    event.respondWith((async () => {
      const cache = await caches.open(API_CACHE);
      try {
        const res = await fetch(request);
        if (res.ok) cache.put(request, res.clone());
        return res;
      } catch {
        const hit = await cache.match(request);
        if (hit) return hit;
        throw new Error('offline');
      }
    })());
    return;
  }

  if (request.mode !== 'navigate') return;

  event.respondWith((async () => {
    const docs = await caches.open(DOC_CACHE);
    try {
      const res = await fetch(request);
      if (res.ok && res.headers.get('content-type')?.includes('text/html')) {
        docs.put(request, res.clone()).then(() => trimDocs(docs)).catch(() => {});
      }
      return res;
    } catch {
      // مفيش نت: آخر نسخة محفوظة من نفس الصفحة، وبعدها نفس المسار بدون بارامترات
      const exact = await docs.match(request, {ignoreSearch: true});
      if (exact) return exact;
      const home = await docs.match('/');
      if (home) return home;
      const all = await docs.keys();
      if (all.length) {
        const any = await docs.match(all[all.length - 1]);
        if (any) return any;
      }
      const offline = await caches.match('/offline.html');
      if (offline) return offline;
      return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:system-ui;padding:40px;text-align:center"><h1>مفيش اتصال بالإنترنت</h1><p>افتح الصفحة تاني لما الشبكة ترجع.</p></body></html>', {status: 200, headers: {'content-type': 'text/html; charset=utf-8'}});
    }
  })());
});
