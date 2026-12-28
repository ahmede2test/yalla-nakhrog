// Offline support only. Never cache pages: the catalog changes with every
// review decision, and a stale page is worse than a fresh request.
const CACHE = 'yalla-offline-v3';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.add('/offline.html'))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('yalla-offline-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  event.respondWith((async () => {
    try {
      return await fetch(request);
    } catch {
      // Only claim "no connection" when the device really is offline.
      // A missing URL (e.g. a verification file that is not deployed yet)
      // must stay a normal 404, not an offline page.
      if (self.navigator && self.navigator.onLine === false) {
        const cached = await caches.match('/offline.html');
        if (cached) return cached;
      }
      return new Response(
        '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>الصفحة مش موجودة | يلا نخرج</title><body style="font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#fffaf4;color:#292c29;text-align:center;padding:32px"><div><p style="color:#8b3034;font-weight:800;letter-spacing:.1em">404</p><h1 style="margin:8px 0 12px;font-size:28px">الصفحة مش موجودة</h1><p style="margin:0;color:#605e59">اللينك اللي فتحته مش على يلا نخرج. <a href="/" style="color:#8b3034;font-weight:800">ارجع للرئيسية</a></p></div></body></html>',
        { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } }
      );
    }
  })());
});
