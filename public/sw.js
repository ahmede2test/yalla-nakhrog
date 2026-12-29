// Offline-first support: الصفحة اللي اتفتحت آخر مرة بتتخزن، فلما النت يقطع
// التطبيق يفتح على آخر نسخة بدل شاشة سودا أو 404.
const CACHE = 'yalla-offline-v5';
const ASSET_CACHE = 'yalla-assets-v2';
const DOC_CACHE = 'yalla-docs-v1';
const CACHEABLE = /^\/(_next\/static|brand|pwa|images|fonts)\//;
const MAX_DOCS = 40;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add('/offline.html')).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('yalla-offline-') && k !== CACHE) || (k.startsWith('yalla-assets-') && k !== ASSET_CACHE)).map((k) => caches.delete(k))))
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
      const offline = await caches.match('/offline.html');
      if (offline) return offline;
      return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><body style="font-family:system-ui;padding:40px;text-align:center"><h1>مفيش اتصال بالإنترنت</h1><p>افتح الصفحة تاني لما الشبكة ترجع.</p></body></html>', {status: 200, headers: {'content-type': 'text/html; charset=utf-8'}});
    }
  })());
});
