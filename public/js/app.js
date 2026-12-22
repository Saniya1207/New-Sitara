/**
 * App bootstrap: auth guard, layout shell, global search (FR-28),
 * offline/sync badge tracking, and service worker update banner.
 */
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from './firebase.js';
import { watchAuth, logoutAdmin } from './auth.js';
import { getAppSettings } from './db/months.js';
import { listAllExpenses } from './db/expenses.js';
import { listParties } from './db/parties.js';
import { listItems, matchItems } from './db/items.js';
import { state, setState } from './state.js';
import { el, clearEl } from './utils/dom.js';
import { formatDateDisplay, todayIST } from './utils/dates.js';
import { formatRupees } from './utils/money.js';
import { renderLoginPage } from './pages/login.js';
import { createSidebar } from './components/sidebar.js';
import { openDrawer } from './components/drawer.js';
import { createTopbar } from './components/topbar.js';
import { createDataTable } from './components/dataTable.js';
import { showToast, handleError } from './components/toast.js';
import { parseHash, navigateRoute } from './router.js';

const appRoot = document.getElementById('app');
let unsubSyncWatchers = [];

function clearSyncWatchers() {
  for (const fn of unsubSyncWatchers) {
    try { fn(); } catch (_) {}
  }
  unsubSyncWatchers = [];
}

function startSyncWatchers() {
  clearSyncWatchers();
  const today = todayIST();
  const pendingMap = { expenses: 0, sales: 0, payments: 0 };

  const recompute = () => {
    setState({ pendingWritesCount: pendingMap.expenses + pendingMap.sales + pendingMap.payments });
  };

  try {
    unsubSyncWatchers.push(
      onSnapshot(
        query(collection(db, 'expenses'), where('date', '==', today)),
        { includeMetadataChanges: true },
        (snap) => {
          pendingMap.expenses = snap.docs.filter((d) => d.metadata.hasPendingWrites).length;
          recompute();
        },
        () => {}
      )
    );
    unsubSyncWatchers.push(
      onSnapshot(
        doc(db, 'dailySales', today),
        { includeMetadataChanges: true },
        (snap) => {
          pendingMap.sales = snap.metadata.hasPendingWrites ? 1 : 0;
          recompute();
        },
        () => {}
      )
    );
    unsubSyncWatchers.push(
      onSnapshot(
        query(collection(db, 'partyPayments'), where('date', '==', today)),
        { includeMetadataChanges: true },
        (snap) => {
          pendingMap.payments = snap.docs.filter((d) => d.metadata.hasPendingWrites).length;
          recompute();
        },
        () => {}
      )
    );
  } catch (err) {
    console.warn('Sync watchers unavailable:', err);
  }
}

async function openGlobalSearchModal(initialTerm = '') {
  const qInput = el('input', { type: 'search', className: 'input', value: initialTerm, placeholder: 'Item, supplier, customer…' });
  const fromInput = el('input', { type: 'date', className: 'input', 'aria-label': 'From date' });
  const toInput = el('input', { type: 'date', className: 'input', 'aria-label': 'To date' });
  const searchBtn = el('button', { type: 'submit', className: 'btn btn-primary btn-sm' }, 'Search');
  const resultsHost = el('div', { style: 'margin-top:12px;' });

  const backdrop = el('div', { className: 'modal-backdrop' });

  async function runSearch() {
    clearEl(resultsHost);
    resultsHost.appendChild(el('div', { className: 'text-muted' }, 'Searching…'));
    try {
      const [expenses, parties, items] = await Promise.all([
        listAllExpenses(),
        listParties(),
        listItems(),
      ]);
      const term = qInput.value.trim().toLowerCase();
      const from = fromInput.value || '';
      const to = toInput.value || '';
      const partyNames = Object.fromEntries(parties.map((p) => [p.id, p.name]));
      const matchedItemIds = new Set(matchItems(items, term).map((i) => i.id));

      const hits = expenses.filter((e) => {
        if (from && e.date < from) return false;
        if (to && e.date > to) return false;
        if (!term) return true;
        const partyName = (partyNames[e.partyId] || '').toLowerCase();
        return (
          (e.itemName || '').toLowerCase().includes(term) ||
          (e.note || '').toLowerCase().includes(term) ||
          partyName.includes(term) ||
          matchedItemIds.has(e.itemId)
        );
      });

      clearEl(resultsHost);
      resultsHost.appendChild(
        createDataTable(
          [
            { key: 'date', label: 'Date', render: (r) => formatDateDisplay(r.date) },
            { key: 'itemName', label: 'Item' },
            { key: 'partyId', label: 'Supplier', render: (r) => partyNames[r.partyId] || '—' },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => formatRupees(r.amount) },
          ],
          hits.slice(0, 50),
          { emptyTitle: 'No matching entries' }
        )
      );
    } catch (err) {
      handleError(err, 'Search failed');
    }
  }

  const box = el(
    'div',
    { className: 'modal-box', style: 'max-width:720px;', onClick: (e) => e.stopPropagation() },
    [
      el('div', { className: 'card-header' }, [
        el('h3', { className: 'card-title' }, 'Global Search'),
        el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
      ]),
      el(
        'form',
        {
          style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:end;',
          onSubmit: (e) => {
            e.preventDefault();
            runSearch();
          },
        },
        [
          el('div', { style: 'flex:2;min-width:180px;' }, qInput),
          el('div', { style: 'flex:1;min-width:130px;' }, fromInput),
          el('div', { style: 'flex:1;min-width:130px;' }, toInput),
          searchBtn,
        ]
      ),
      resultsHost,
    ]
  );

  backdrop.appendChild(box);
  backdrop.addEventListener('click', () => backdrop.remove());
  document.body.appendChild(backdrop);
  qInput.focus();
  if (initialTerm) runSearch();
}

async function handleLogout() {
  try {
    clearSyncWatchers();
    await logoutAdmin();
    showToast('Signed out', 'info');
  } catch (err) {
    handleError(err, 'Logout failed');
  }
}

function renderShell() {
  clearEl(appRoot);
  const { route } = parseHash();
  const contentRoot = el('main', { className: 'page-content', id: 'pageContent' });

  const sidebar = createSidebar(route, handleLogout);
  const topbar = createTopbar({
    onMenuClick: () => openDrawer(parseHash().route, handleLogout),
    onSearchSubmit: (q) => openGlobalSearchModal(q),
    onLogout: handleLogout,
  });

  const mainArea = el('div', { className: 'main-area' }, [topbar, contentRoot]);
  appRoot.appendChild(el('div', { className: 'app-shell' }, [sidebar, mainArea]));
  navigateRoute(contentRoot);
}

window.addEventListener('hashchange', () => {
  if (state.user) renderShell();
});

window.addEventListener('online', () => {
  setState({ online: true });
  showToast('Back online — syncing any saved entries.', 'success', 3500);
});
window.addEventListener('offline', () => {
  setState({ online: false });
  showToast('You are offline. Entries will save locally and sync when internet returns.', 'error', 5500);
});

if (!navigator.onLine) {
  setTimeout(() => {
    showToast('You are offline. Entries will save locally and sync when internet returns.', 'error', 5500);
  }, 600);
}

// Service worker registration + update banner
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./service-worker.js');
      const showUpdateBanner = (worker) => {
        if (!worker || document.getElementById('swUpdateBanner')) return;
        const bar = el('div', {
          id: 'swUpdateBanner',
          className: 'banner',
          style: 'position:fixed;bottom:16px;left:16px;right:16px;z-index:95;max-width:480px;margin:0 auto;',
        }, [
          el('span', {}, 'New version available, tap to refresh'),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-primary',
            onClick: () => worker.postMessage({ type: 'SKIP_WAITING' }),
          }, 'Refresh'),
        ]);
        document.body.appendChild(bar);
      };

      if (reg.waiting) showUpdateBanner(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(nw);
          }
        });
      });

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    } catch (err) {
      console.warn('SW registration failed:', err);
    }
  });
}

watchAuth(async (user) => {
  if (!user) {
    clearSyncWatchers();
    renderLoginPage(appRoot);
    return;
  }
  try {
    const settings = await getAppSettings();
    setState({ settings });
  } catch (err) {
    console.warn('Settings load warning:', err);
  }
  startSyncWatchers();
  renderShell();
});
