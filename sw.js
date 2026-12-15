/* راسخ — service worker (بناء 54) */
const VERSION = 'rasikh-v57';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './css/styles.css',
  './js/store.js', './js/srs.js', './js/extract.js', './js/plan.js',
  './js/ui.js', './js/blobs.js', './js/glossary.js', './js/translate.js', './js/now.js',
  './js/review.js', './js/practice.js', './js/practice2.js', './js/practice3.js', './js/practice4.js',
  './js/import2.js', './js/insight.js', './js/insight2.js', './js/insight3.js', './js/insight4.js',
  './js/exam.js', './js/exam2.js', './js/tools2.js', './js/tools3.js',
  './js/lecture.js', './js/timereal.js', './js/daily.js', './js/pretest.js', './js/drglossary.js', './js/voicenote.js', './js/screens.js', './js/app.js',
  './fonts/Cairo-arabic.woff2', './fonts/Cairo-latin.woff2',
  './fonts/ReadexPro-arabic.woff2', './fonts/ReadexPro-latin.woff2',
  './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png'
];

/* الكاش بيتكتب مرة واحدة بس: وقت التثبيت، وكل ملف بيتجاب من النت وقتها.
   مفيش أي كتابة في الكاش بعد كده — عشان مستحيل يبقى في الكاش ملفات من نسختين
   مختلفتين في نفس الوقت (ده اللي كان بيخلي التطبيق يقرا app.js قديم مع screens.js جديد). */
async function fillShell() {
  const c = await caches.open(VERSION);
  await Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' }))));
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await fillShell();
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
  /* الكاش ممكن يكون اتفضّى (تحديث يدوي أو تصفير) والسيرفس وركر لسه شغال —
     ساعتها التطبيق بيطلب منه يعيد تعبئة الشل، وإلا كان هيفضل من غير نسخة أوفلاين */
  if (e.data === 'rewarm') e.waitUntil(fillShell());
});

/* ===== استراتيجية الجلب =====
   الشل من الكاش فورًا (بداية سريعة بدون نت)، والنسخة الجديدة بتوصل عن طريق تغيير
   رقم VERSION: المتصفح بيلاحظ إن sw.js اتغير، بيثبّت نسخة جديدة (بكاش جديد كامل)،
   بيمسح الكاش القديم، والتطبيق بيعمل reload مرة واحدة.
   أي طلب بـ cache:'no-store' (زي build.json) بيعدي للنت على طول بدون كاش. */
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.cache === 'no-store') {
    e.respondWith(fetch(req).catch(() => Response.error()));
    return;
  }

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const hit = await caches.match('./index.html', { ignoreSearch: true });
      if (hit) return hit;
      try { return await fetch(req, { cache: 'no-store' }); } catch (err) { return Response.error(); }
    })());
    return;
  }

  e.respondWith((async () => {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); } catch (err) { return Response.error(); }
  })());
});
