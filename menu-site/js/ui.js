/**
 * Shared UI chrome & reusable component helpers for New Sitara Customer QR Menu.
 */
import { CONFIG } from './config.js';
import { subscribe as subscribeCart } from './cart.js';
import { getLang, loadTranslations, applyTranslations, t } from './i18n.js';

const TABLE_KEY = 'ns_table_v1';

/**
 * Capture ?table=X from URL once and persist in localStorage across navigation.
 */
export function initTableNumber() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('table');
    if (raw !== null) {
      const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
      if (cleaned) {
        localStorage.setItem(TABLE_KEY, cleaned);
        return cleaned;
      }
    }
    return localStorage.getItem(TABLE_KEY) || '';
  } catch {
    return '';
  }
}

export function getTableNumber() {
  try {
    return localStorage.getItem(TABLE_KEY) || '';
  } catch {
    return '';
  }
}

function starSvg(cls = 'app-bar-star') {
  return `<svg class="${cls}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <path d="M32 4L39.2 22.8L59 24.4L43.8 37.2L48.6 56.6L32 46.2L15.4 56.6L20.2 37.2L5 24.4L24.8 22.8L32 4Z" fill="url(#nsGold)" stroke="#85621E" stroke-width="1.8" stroke-linejoin="round"/>
    <defs>
      <linearGradient id="nsGold" x1="8" y1="6" x2="56" y2="56" gradientUnits="userSpaceOnUse">
        <stop stop-color="#F6E29B"/>
        <stop offset="0.55" stop-color="#C9A24B"/>
        <stop offset="1" stop-color="#9A7222"/>
      </linearGradient>
    </defs>
  </svg>`;
}

/**
 * Render the shared Top App Bar + Slide-in Navigation Drawer + Toast container.
 */
export async function initAppChrome(options = {}) {
  const {
    activePage = 'home',
    titleOverride = '',
    subtitleOverride = '',
    showBack = false,
    backHref = './menu.html',
  } = options;

  const tableNo = initTableNumber();
  await loadTranslations(getLang());

  const shell = document.querySelector('.app-shell');
  if (!shell) return;

  const langBadgeText = getLang() === 'hi' ? 'EN' : 'हि';
  const titleText = titleOverride || 'New Sitara';
  const subtitleText = subtitleOverride || 'Restaurant & Caterers';

  const header = document.createElement('header');
  header.className = 'app-bar';
  header.setAttribute('role', 'banner');
  header.innerHTML = `
    <div class="app-bar-row">
      <div class="app-bar-left">
        ${showBack
          ? `<a class="icon-btn" href="${backHref}" aria-label="Back">
               <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
             </a>`
          : `<button type="button" class="icon-btn" id="drawerOpenBtn" aria-label="${t('nav.openMenu', 'Open menu')}" aria-expanded="false" aria-controls="navDrawer">
               <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>
             </button>`
        }
      </div>

      <a href="./index.html" class="app-bar-brand">
        ${starSvg()}
        <span class="app-bar-title">${escapeHtml(titleText)}</span>
        <span class="app-bar-subtitle">${escapeHtml(subtitleText)}</span>
      </a>

      <div class="app-bar-right">
        <a class="icon-btn lang-chip-btn" href="./language.html" aria-label="${t('nav.language', 'Language')}">
          <span class="lang-chip-circle">${langBadgeText}</span>
        </a>
        ${CONFIG.ORDER_LIST ? `
          <a class="icon-btn" href="./order-list.html" aria-label="${t('nav.orderList', 'My Order List')}">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            <span class="cart-badge-count hidden" id="appBarCartBadge">0</span>
          </a>
        ` : ''}
      </div>
    </div>
    ${tableNo ? `
      <div class="table-chip-row">
        <span class="table-chip" id="appBarTableChip">${t('common.table', 'Table')} ${escapeHtml(tableNo)}</span>
      </div>
    ` : ''}
  `;

  shell.prepend(header);

  // Keep --header-height in sync with actual rendered app-bar height (accounts for Table chip row)
  const syncHeaderHeight = () => {
    const h = header.getBoundingClientRect().height;
    if (h > 0) {
      document.documentElement.style.setProperty('--header-height', `${Math.ceil(h)}px`);
    }
  };
  syncHeaderHeight();
  requestAnimationFrame(syncHeaderHeight);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncHeaderHeight).observe(header);
  }
  window.addEventListener('resize', syncHeaderHeight, { passive: true });

  // Drawer + Backdrop
  const backdrop = document.createElement('div');
  backdrop.className = 'drawer-backdrop';
  backdrop.id = 'drawerBackdrop';

  const drawer = document.createElement('aside');
  drawer.className = 'nav-drawer';
  drawer.id = 'navDrawer';
  drawer.setAttribute('aria-label', 'Site Navigation');

  const navItems = [
    { id: 'home', href: './index.html', labelKey: 'nav.home', fallback: 'Home', icon: '🏠' },
    { id: 'menu', href: './menu.html', labelKey: 'nav.menu', fallback: 'Menu', icon: '📖' },
    ...(CONFIG.ORDER_LIST ? [{ id: 'order-list', href: './order-list.html', labelKey: 'nav.orderList', fallback: 'My Order List', icon: '🛒' }] : []),
    { id: 'bulk-orders', href: './bulk-orders.html', labelKey: 'nav.bulkOrders', fallback: 'Bulk Orders (Per Kg)', icon: '🍲' },
    { id: 'language', href: './language.html', labelKey: 'nav.language', fallback: 'Language', icon: '🌐' },
    { id: 'about', href: './about.html', labelKey: 'nav.about', fallback: 'About Us', icon: '⭐' },
    { id: 'contact', href: './contact.html', labelKey: 'nav.contact', fallback: 'Contact Us', icon: '📞' },
  ];

  const waUrl = `https://wa.me/${CONFIG.WHATSAPP}`;
  drawer.innerHTML = `
    <div class="drawer-header">
      <div class="drawer-brand">
        ${starSvg('app-bar-star')}
        <div>
          <div class="drawer-brand-name">${escapeHtml(CONFIG.RESTAURANT_NAME)}</div>
          <div class="drawer-brand-tag">${escapeHtml(CONFIG.TAGLINE)}</div>
        </div>
      </div>
      <button type="button" class="icon-btn" id="drawerCloseBtn" aria-label="${t('nav.closeMenu', 'Close menu')}">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
    <nav class="drawer-nav">
      ${navItems.map((item) => `
        <a class="drawer-link ${activePage === item.id ? 'active' : ''}" href="${item.href}">
          <span aria-hidden="true">${item.icon}</span>
          <span data-i18n="${item.labelKey}">${escapeHtml(t(item.labelKey, item.fallback))}</span>
        </a>
      `).join('')}
      <div class="drawer-divider"></div>
      <a class="drawer-link drawer-link--wa" href="${waUrl}" target="_blank" rel="noopener noreferrer">
        <span aria-hidden="true">💬</span>
        <span data-i18n="nav.chatWhatsapp">${escapeHtml(t('nav.chatWhatsapp', 'Chat on WhatsApp'))}</span>
      </a>
    </nav>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  // Toast element
  if (!document.getElementById('nsToast')) {
    const toast = document.createElement('div');
    toast.id = 'nsToast';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }

  // Drawer open/close wiring
  const openBtn = document.getElementById('drawerOpenBtn');
  const closeBtn = document.getElementById('drawerCloseBtn');
  const toggleDrawer = (open) => {
    drawer.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
    if (openBtn) openBtn.setAttribute('aria-expanded', String(open));
    if (open) closeBtn?.focus();
    else openBtn?.focus();
  };

  openBtn?.addEventListener('click', () => toggleDrawer(true));
  closeBtn?.addEventListener('click', () => toggleDrawer(false));
  backdrop.addEventListener('click', () => toggleDrawer(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('open')) {
      toggleDrawer(false);
    }
  });

  // Live cart badge subscription
  if (CONFIG.ORDER_LIST) {
    const badge = document.getElementById('appBarCartBadge');
    subscribeCart(({ count }) => {
      if (!badge) return;
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count <= 0);
    });
  }

  applyTranslations(document);
  registerServiceWorker();
}

let toastTimer = null;
export function showToast(message, durationMs = 2200) {
  const el = document.getElementById('nsToast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), durationMs);
}

export function openBottomSheet(contentHtml) {
  closeBottomSheet();
  const backdrop = document.createElement('div');
  backdrop.className = 'bottom-sheet-backdrop';
  backdrop.id = 'nsBottomSheet';
  backdrop.innerHTML = `
    <div class="bottom-sheet" role="dialog" aria-modal="true">
      <div class="bottom-sheet-handle"></div>
      <div class="bottom-sheet-body">${contentHtml}</div>
    </div>
  `;
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('open'));
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeBottomSheet();
  });
  return backdrop;
}

export function closeBottomSheet() {
  const existing = document.getElementById('nsBottomSheet');
  if (!existing) return;
  existing.classList.remove('open');
  setTimeout(() => existing.remove(), 220);
}

export function createDietMark(type = 'veg') {
  const normalized = type === 'nonveg' || type === 'egg' ? type : 'veg';
  return `<span class="diet-mark diet-mark--${normalized}" title="${normalized}" aria-label="${normalized}"></span>`;
}

export function createCornerOrnaments() {
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 14V4a2 2 0 0 1 2-2h10"/><path d="M6 10V6h4"/></svg>`;
  return `
    <span class="corner-ornament corner-ornament--tl" aria-hidden="true">${svg}</span>
    <span class="corner-ornament corner-ornament--tr" aria-hidden="true">${svg}</span>
    <span class="corner-ornament corner-ornament--bl" aria-hidden="true">${svg}</span>
    <span class="corner-ornament corner-ornament--br" aria-hidden="true">${svg}</span>
  `;
}

export function createMosqueSkyline() {
  return `<svg class="mosque-skyline" viewBox="0 0 430 90" fill="currentColor" aria-hidden="true">
    <path d="M0 90V72h18V56l6-8 6 8v16h16V60h12V46c0-8 10-14 14-18 4 4 14 10 14 18v14h14V48l5-10 5 10v24h18V58c0-10 12-16 18-22 6 6 18 12 18 22v14h14V36l6-14 6 14v36h14V54c0-14 16-24 25-32 9 8 25 18 25 32v18h14V36l6-14 6 14v36h16V58c0-10 12-16 18-22 6 6 18 12 18 22v14h14V48l5-10 5 10v24h18V56l6-8 6 8v16h20v18H0Z" opacity="0.9"/>
  </svg>`;
}

export function createSkeleton(count = 4) {
  return Array.from({ length: count }, () => `
    <div class="gold-card" style="margin-bottom:12px;">
      <div class="skeleton" style="height:18px;width:55%;margin-bottom:8px;"></div>
      <div class="skeleton" style="height:13px;width:85%;margin-bottom:10px;"></div>
      <div class="skeleton" style="height:26px;width:30%;"></div>
    </div>
  `).join('');
}

export function createEmptyState(title, desc, actionHtml = '') {
  return `
    <div class="gold-card empty-state">
      <div style="font-size:2rem;" aria-hidden="true">🍽️</div>
      <h2 class="empty-state-title">${escapeHtml(title)}</h2>
      <p style="margin:0 0 14px;font-size:0.9rem;">${escapeHtml(desc)}</p>
      ${actionHtml}
    </div>
  `;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    window.location.reload();
  });

  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      reg.update().catch(() => {});
    })
    .catch(() => {});
}
