/**
 * Service worker for New Sitara Khata PWA.
 * Caches app shell, local vendor libraries, fonts, icons, and pinned Firebase SDK.
 */
const CACHE_NAME = 'new-sitara-v1.5.0';

const PRECACHE_URLS = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './css/theme.css',
  './css/base.css',
  './css/components.css',
  './css/pages.css',
  './fonts/fonts.css',
  './brand/star-mark.svg',
  './brand/logo.svg',
  './brand/logo-print.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.png',
  './vendor/chart.umd.js',
  './vendor/jspdf.umd.min.js',
  './vendor/jspdf.plugin.autotable.min.js',
  './vendor/xlsx.full.min.js',
  './vendor/qrcode.js',
  './js/app.js',
  './js/firebase.js',
  './js/auth.js',
  './js/router.js',
  './js/state.js',
  './js/seed-data.js',
  './js/menu-seed.json',
  './js/import-nov-dec.js',
  './js/utils/money.js',
  './js/utils/dates.js',
  './js/utils/dom.js',
  './js/utils/labels.js',
  './js/db/audit.js',
  './js/db/categories.js',
  './js/db/items.js',
  './js/db/expenses.js',
  './js/db/sales.js',
  './js/db/parties.js',
  './js/db/payments.js',
  './js/db/staff.js',
  './js/db/salary.js',
  './js/db/fixedCosts.js',
  './js/db/summaries.js',
  './js/db/months.js',
  './js/db/menu.js',
  './js/services/summary.js',
  './js/services/reports.js',
  './js/services/monthClose.js',
  './js/services/udhaar.js',
  './js/services/backup.js',
  './js/services/exportPdf.js',
  './js/services/exportExcel.js',
  './js/components/toast.js',
  './js/components/logo.js',
  './js/components/filigree.js',
  './js/components/chip.js',
  './js/components/syncBadge.js',
  './js/components/monthPicker.js',
  './js/components/statCard.js',
  './js/components/sidebar.js',
  './js/components/drawer.js',
  './js/components/topbar.js',
  './js/components/dataTable.js',
  './js/components/calendar.js',
  './js/components/itemPicker.js',
  './js/components/expenseRow.js',
  './js/components/charts.js',
  './js/pages/login.js',
  './js/pages/dashboard.js',
  './js/pages/addExpenses.js',
  './js/pages/addSales.js',
  './js/pages/dayDetail.js',
  './js/pages/monthReport.js',
  './js/pages/yearView.js',
  './js/pages/suppliers.js',
  './js/pages/customers.js',
  './js/pages/partyLedger.js',
  './js/pages/staff.js',
  './js/pages/fixedCosts.js',
  './js/pages/items.js',
  './js/pages/menuManager.js',
  './js/pages/qrGenerator.js',
  './js/pages/settingsBackup.js',
  './js/pages/settingsSecurity.js',
  './js/pages/settingsMaintenance.js',
  'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js',
  'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept Firestore/Auth API traffic
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com')
  ) {
    return;
  }

  const isStaticAsset =
    url.pathname.includes('/vendor/') ||
    url.pathname.includes('/fonts/') ||
    url.pathname.includes('/icons/') ||
    url.pathname.includes('/brand/') ||
    url.hostname === 'www.gstatic.com';

  if (isStaticAsset) {
    // Cache-first for heavy vendor libs, fonts, icons, and pinned Firebase SDK
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first for HTML/CSS/JS so updates appear immediately, with offline cache fallback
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
          if (req.mode === 'navigate') return caches.match('./offline.html');
          return new Response('', { status: 503 });
        })
      )
  );
});
