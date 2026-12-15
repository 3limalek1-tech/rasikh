/* راسخ — service worker */
const VERSION = 'rasikh-v36';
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

const NET_FIRST = /\.(?:html|css|js|webmanifest|json)$|\/$/i;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate' || NET_FIRST.test(url.pathname)) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const c = await caches.open(VERSION);
          c.put(req, fresh.clone());
          return fresh;
        }
        throw new Error('bad status');
      } catch (err) {
        const cached = await caches.match(req, { ignoreSearch: true });
        return cached || (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        const c = await caches.open(VERSION);
        c.put(req, res.clone());
      }
      return res;
    } catch (err) {
      return cached || Response.error();
    }
  })());
});
