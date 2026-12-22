/**
 * Service Worker for New Sitara Customer QR Menu PWA.
 * Scoped strictly to the menu site; never caches or touches the admin khata app.
 */
const CACHE_NAME = 'new-sitara-menu-v1.0.0';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './menu.json',
  './css/menu.css',
  './js/menu.js',
  './assets/star-mark.svg',
  './assets/logo.svg',
  './assets/logo.png',
  './icons/favicon.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never intercept Firestore REST API calls; menu.js handles localStorage + menu.json fallback
  if (url.hostname.includes('firestore.googleapis.com')) {
    return;
  }

  // Cache-first for static assets, fonts, icons, and item images
  const isAsset =
    url.pathname.includes('/assets/') ||
    url.pathname.includes('/icons/') ||
    url.hostname === 'fonts.gstatic.com' ||
    req.destination === 'image';

  if (isAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => new Response('', { status: 404 }));
      })
    );
    return;
  }

  // Network-first for HTML/CSS/JS/menu.json so updates appear immediately, with offline cache fallback
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && url.origin === self.location.origin) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('', { status: 503 });
        })
      )
  );
});
