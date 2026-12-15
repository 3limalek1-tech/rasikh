/* راسخ — service worker */
const VERSION = 'rasikh-v37';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/styles.css',
  './js/store.js', './js/srs.js', './js/extract.js', './js/plan.js',
  './js/ui.js', './js/blobs.js', './js/glossary.js', './js/translate.js', './js/now.js',
  './js/review.js', './js/practice.js', './js/practice2.js', './js/practice3.js', './js/practice4.js',
  './js/import2.js', './js/insight.js', './js/insight2.js', './js/insight3.js', './js/insight4.js',
  './js/exam.js', './js/exam2.js', './js/tools2.js', './js/tools3.js',
  './js/lecture.js', './js/screens.js', './js/app.js',
  './fonts/Cairo-arabic.woff2', './fonts/Cairo-latin.woff2',
  './fonts/ReadexPro-arabic.woff2', './fonts/ReadexPro-latin.woff2',
  './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'skip-waiting') self.skipWaiting();
});

/* ===== استراتيجية الجلب =====
   الشل كله من الكاش فورًا (بداية سريعة)، والصفحة نفسها بتتحدث في الخلفية.
   النسخة الجديدة بتوصل عن طريق تغيير رقم VERSION في الملف ده: المتصفح بيلاحظ
   إن sw.js اتغير، بيثبّت نسخة جديدة، بيمسح الكاش القديم، والتطبيق بيعمل reload
   مرة واحدة. يعني التحديث مش محتاج نت في كل فتحة. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    const net = fetch(req, { cache: 'no-store' }).then((res) => {
      if (res && res.ok) caches.open(VERSION).then((c) => c.put('./index.html', res.clone()));
      return res;
    }).catch(() => null);
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => (await caches.match('./index.html', { ignoreSearch: true })) || (await net) || Response.error())());
    return;
  }

  const net = fetch(req).then((res) => {
    if (res && res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
    return res;
  }).catch(() => null);
  e.respondWith((async () => (await caches.match(req, { ignoreSearch: true })) || (await net) || Response.error())());
});
