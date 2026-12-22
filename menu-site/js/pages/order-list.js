import { CONFIG } from '../config.js';
import {
  initAppChrome,
  getTableNumber,
  openBottomSheet,
  closeBottomSheet,
  createEmptyState,
  showToast,
  escapeHtml,
} from '../ui.js';
import {
  getItems,
  setQty,
  remove,
  clear,
  subtotal,
  subscribe as subscribeCart,
} from '../cart.js';
import { getDishName, t } from '../i18n.js';

function formatSizeLabel(size) {
  if (size === 'half') return t('common.half', 'Half');
  if (size === 'full') return t('common.full', 'Full');
  return '';
}

function buildWhatsAppUrl(items, total) {
  const tableNo = getTableNumber();
  const c = CONFIG.CURRENCY;
  const lines = [
    `*${CONFIG.RESTAURANT_NAME}*`,
    tableNo ? `Table: ${tableNo}` : 'Order List',
    '----------------',
    ...items.map((item) => {
      const sizeTxt = item.size ? ` (${formatSizeLabel(item.size)})` : '';
      return `• ${item.name}${sizeTxt} × ${item.qty} = ${c}${item.price * item.qty}`;
    }),
    '----------------',
    `*Estimated Total: ${c}${total}*`,
  ];
  return `https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function openWaiterOverlay(items, total) {
  const existing = document.getElementById('waiterOverlay');
  if (existing) existing.remove();

  const tableNo = getTableNumber();
  const c = CONFIG.CURRENCY;

  const overlay = document.createElement('div');
  overlay.className = 'waiter-overlay';
  overlay.id = 'waiterOverlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Waiter Order Summary');

  overlay.innerHTML = `
    <div class="waiter-header">
      <h2 class="waiter-title">${escapeHtml(CONFIG.RESTAURANT_NAME)}</h2>
      <button type="button" class="icon-btn" id="waiterCloseTopBtn" aria-label="Close summary">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>

    ${tableNo ? `<div class="waiter-table-banner">${escapeHtml(t('common.table', 'Table'))} ${escapeHtml(tableNo)}</div>` : ''}

    <div class="waiter-items">
      ${items.map((item) => {
        const sizeTxt = item.size ? ` (${formatSizeLabel(item.size)})` : '';
        return `
          <div class="waiter-item-row">
            <span>${escapeHtml(item.name)}${escapeHtml(sizeTxt)}</span>
            <span class="waiter-item-qty">× ${item.qty}</span>
          </div>
        `;
      }).join('')}
    </div>

    <div class="waiter-total-bar">
      <span>${escapeHtml(t('order.estimatedTotal', 'Estimated Total'))}</span>
      <span>${c}${total}</span>
    </div>

    <button type="button" class="btn btn--gold btn--block" id="waiterCloseBottomBtn">Close</button>
  `;

  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('#waiterCloseTopBtn')?.addEventListener('click', close);
  overlay.querySelector('#waiterCloseBottomBtn')?.addEventListener('click', close);
  overlay.querySelector('#waiterCloseTopBtn')?.focus();
}

function openClearConfirmSheet() {
  const sheet = openBottomSheet(`
    <h3 style="margin:0 0 6px;font-family:var(--font-display);font-size:1.15rem;color:var(--color-green-950);">Clear Order List?</h3>
    <p style="margin:0 0 16px;font-size:0.9rem;color:var(--color-text-muted);">This will remove all items from your list.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <button type="button" class="btn btn--outline" id="confirmCancelBtn">Keep List</button>
      <button type="button" class="btn btn--danger-outline" id="confirmClearBtn">Yes, Clear</button>
    </div>
  `);

  sheet.querySelector('#confirmCancelBtn')?.addEventListener('click', closeBottomSheet);
  sheet.querySelector('#confirmClearBtn')?.addEventListener('click', () => {
    clear();
    closeBottomSheet();
    showToast('Order list cleared');
  });
}

function renderOrderList({ items, subtotal: total }) {
  const container = document.getElementById('orderListContainer');
  if (!container) return;

  if (!CONFIG.ORDER_LIST) {
    container.innerHTML = createEmptyState(
      'View-Only Menu',
      'Order list helper is currently turned off.',
      `<a class="btn btn--gold" href="./menu.html">${escapeHtml(t('order.browseMenu', 'Browse Menu'))}</a>`
    );
    return;
  }

  if (!items || items.length === 0) {
    container.innerHTML = createEmptyState(
      t('order.emptyTitle', 'Your order list is empty'),
      t('order.emptyDesc', 'Tap + on any dish in the menu to add items for your waiter or WhatsApp.'),
      `<a class="btn btn--gold" href="./menu.html">${escapeHtml(t('order.browseMenu', 'Browse Menu'))}</a>`
    );
    return;
  }

  const c = CONFIG.CURRENCY;
  const waHref = buildWhatsAppUrl(items, total);

  container.innerHTML = `
    <h1 class="order-page-title">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
      <span data-i18n="order.title">${escapeHtml(t('order.title', 'My Order List'))}</span>
    </h1>

    <div class="order-items-list">
      ${items.map((item) => {
        const sizeLabel = formatSizeLabel(item.size);
        const displayName = getDishName(item);
        return `
          <article class="order-row" data-item-id="${escapeHtml(item.itemId)}" data-size="${escapeHtml(item.size || '')}">
            <div class="order-thumb">
              ${item.photoUrl
                ? `<img class="order-thumb-img" src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(displayName)}" />
                   <span class="order-thumb-icon hidden" aria-hidden="true">🍽️</span>`
                : `<span class="order-thumb-icon" aria-hidden="true">🍽️</span>`
              }
            </div>
            <div class="order-row-info">
              <div class="order-row-name">${escapeHtml(displayName)}</div>
              <div class="order-row-meta">
                ${sizeLabel ? `<span class="order-size-tag">${escapeHtml(sizeLabel)}</span>` : ''}
                <span class="order-unit-price">${c}${item.price}</span>
              </div>
            </div>
            <div class="order-row-controls">
              <div class="qty-stepper">
                <button type="button" class="qty-stepper-btn" data-action="minus" aria-label="Decrease quantity">−</button>
                <span class="qty-stepper-val">${item.qty}</span>
                <button type="button" class="qty-stepper-btn" data-action="plus" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="order-delete-btn" data-action="delete" aria-label="Remove ${escapeHtml(item.name)}">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              </button>
            </div>
          </article>
        `;
      }).join('')}
    </div>

    <div class="order-total-box">
      <span class="order-total-label" data-i18n="order.estimatedTotal">${escapeHtml(t('order.estimatedTotal', 'Estimated Total'))}</span>
      <span class="order-total-amount">${c}${total}</span>
    </div>

    <div class="order-actions">
      <button type="button" class="btn btn--green btn--block" id="showWaiterBtn">
        <span aria-hidden="true">🛎️</span>
        <span data-i18n="order.showWaiter">${escapeHtml(t('order.showWaiter', 'Show to Waiter'))}</span>
      </button>

      <a class="btn btn--whatsapp btn--block" id="sendWhatsappBtn" href="${waHref}" target="_blank" rel="noopener noreferrer">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.8 14.01c-.25.7-1.43 1.33-1.97 1.41-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.31.39-.44.52-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.27.1 1.75.83 2.05.98.3.15.5.22.57.35.08.13.08.73-.17 1.43z"/></svg>
        <span data-i18n="order.sendWhatsapp">${escapeHtml(t('order.sendWhatsapp', 'Send on WhatsApp'))}</span>
      </a>

      <button type="button" class="btn btn--danger-outline btn--block" id="clearListBtn">
        <span aria-hidden="true">🗑️</span>
        <span data-i18n="order.clearList">${escapeHtml(t('order.clearList', 'Clear List'))}</span>
      </button>
    </div>

    <p class="order-thanks" data-i18n="order.thanksFooter">${escapeHtml(t('order.thanksFooter', 'Thank you for dining with us!'))}</p>
  `;

  container.querySelectorAll('.order-thumb-img').forEach((img) => {
    const showFallback = () => {
      img.classList.add('hidden');
      img.nextElementSibling?.classList.remove('hidden');
    };
    if (img.complete && img.naturalWidth === 0) showFallback();
    else img.addEventListener('error', showFallback);
  });

  container.querySelectorAll('.order-row').forEach((row) => {
    const itemId = row.getAttribute('data-item-id');
    const size = row.getAttribute('data-size') || null;
    const current = items.find((i) => i.itemId === itemId && (i.size || '') === (size || ''));
    const curQty = current ? current.qty : 1;

    row.querySelector('[data-action="minus"]')?.addEventListener('click', () => setQty(itemId, size, curQty - 1));
    row.querySelector('[data-action="plus"]')?.addEventListener('click', () => setQty(itemId, size, curQty + 1));
    row.querySelector('[data-action="delete"]')?.addEventListener('click', () => {
      remove(itemId, size);
      showToast('Item removed');
    });
  });

  document.getElementById('showWaiterBtn')?.addEventListener('click', () => {
    openWaiterOverlay(getItems(), subtotal());
  });
  document.getElementById('clearListBtn')?.addEventListener('click', openClearConfirmSheet);
}

async function initOrderListPage() {
  await initAppChrome({
    activePage: 'order-list',
    titleOverride: 'New Sitara',
    subtitleOverride: 'Restaurant & Caterers',
  });

  subscribeCart(renderOrderList);
}

initOrderListPage();
