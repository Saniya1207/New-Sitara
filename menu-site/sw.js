/**
 * Service Worker for New Sitara Customer QR Menu.
 * Scoped strictly to /menu-site/ (./); never touches khata/admin code.
 */
const CACHE_NAME = 'ns-menu-v32';

const PRECACHE_URLS = [
  './',
  './index.html',
  './menu.html',
  './dish.html',
  './order-list.html',
  './bulk-orders.html',
  './language.html',
  './about.html',
  './contact.html',
  './manifest.json',
  './css/theme.css',
  './css/components.css',
  './css/pages/home.css',
  './css/pages/menu.css',
  './css/pages/dish.css',
  './css/pages/order-list.css',
  './css/pages/bulk-orders.css',
  './css/pages/language.css',
  './css/pages/about.css',
  './css/pages/contact.css',
  './js/config.js',
  './js/firebase.js',
  './js/data.js',
  './js/cart.js',
  './js/i18n.js',
  './js/ui.js',
  './js/pages/home.js',
  './js/pages/menu.js',
  './js/pages/dish.js',
  './js/pages/order-list.js',
  './js/pages/bulk-orders.js',
  './js/pages/language.js',
  './js/pages/about.js',
  './js/pages/contact.js',
  './data/menu.json',
  './data/i18n/en.json',
  './data/i18n/hi.json',
  './icons/favicon.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PRECACHE_URLS.map((url) =>
          fetch(url, { cache: 'reload' })
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => {})
        )
      )
    )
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

  // Never intercept Firestore API calls; data.js handles cache + fallback
  if (url.hostname.includes('firestore.googleapis.com')) {
    return;
  }

  // Cache-first for static images, icons, and Google Fonts files
  const isAsset =
    url.pathname.includes('/icons/') ||
    url.pathname.includes('/img/') ||
    url.pathname.includes('/assets/') ||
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

  // Network-first for HTML/CSS/JS/JSON so updates appear immediately, with offline cache fallback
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
        caches.match(req, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('', { status: 503 });
        })
      )
  );
});
