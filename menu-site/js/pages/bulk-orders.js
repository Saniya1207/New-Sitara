import { CONFIG } from '../config.js';
import {
  initAppChrome,
  createCornerOrnaments,
  createDietMark,
  escapeHtml,
} from '../ui.js';
import { loadMenuData } from '../data.js';
import { getLang, getDishName } from '../i18n.js';

function renderBulkOrders(items) {
  const listEl = document.getElementById('bulkList');
  if (!listEl) return;

  const lang = getLang();
  const c = CONFIG.CURRENCY;
  const rows = Array.isArray(items) ? items : [];

  if (rows.length === 0) {
    listEl.innerHTML = `<p style="text-align:center;color:var(--color-cream-200);padding:20px 0;">${
      lang === 'hi' ? 'जल्द ही बल्क ऑर्डर रेट उपलब्ध होंगे।' : 'Bulk order rates will be updated soon.'
    }</p>`;
    return;
  }

  listEl.innerHTML = rows
    .map((item) => {
      const displayName = getDishName(item);
      const isAvail = item.available !== false;
      const priceText = item.pricePerKg != null ? `${c}${item.pricePerKg}` : (lang === 'hi' ? 'पूछें' : 'Ask');
      const unitText = item.pricePerKg != null ? (lang === 'hi' ? 'प्रति किलो' : 'per kg') : '';

      return `
        <article class="bulk-item-card ${isAvail ? '' : 'bulk-item-card--off'}">
          <div class="bulk-thumb">
            ${item.photoUrl
              ? `<img class="bulk-thumb-img" src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(displayName)}" loading="lazy" />
                 <span class="bulk-thumb-icon hidden" aria-hidden="true">🍲</span>`
              : `<span class="bulk-thumb-icon" aria-hidden="true">🍲</span>`
            }
          </div>
          <div class="bulk-item-info">
            <div class="bulk-item-name-row">
              ${createDietMark(item.type)}
              <span class="bulk-item-name">${escapeHtml(displayName)}</span>
            </div>
            <div class="bulk-item-note">${
              isAvail
                ? (lang === 'hi' ? 'शादी • पार्टी • इवेंट्स के लिए' : 'Freshly made to order')
                : (lang === 'hi' ? 'फिलहाल उपलब्ध नहीं' : 'Currently unavailable')
            }</div>
          </div>
          <div class="bulk-price-badge">
            <span class="bulk-price-val">${escapeHtml(priceText)}</span>
            ${unitText ? `<span class="bulk-price-unit">${escapeHtml(unitText)}</span>` : ''}
          </div>
        </article>
      `;
    })
    .join('');

  listEl.querySelectorAll('.bulk-thumb-img').forEach((img) => {
    const showFallback = () => {
      img.classList.add('hidden');
      img.nextElementSibling?.classList.remove('hidden');
    };
    if (img.complete && img.naturalWidth === 0) showFallback();
    else img.addEventListener('error', showFallback);
  });
}

function initContactButtons() {
  const waBtn = document.getElementById('bulkWaBtn');
  const callBtn = document.getElementById('bulkCallBtn');
  const phoneDigits = String(CONFIG.WHATSAPP || '918830535029').replace(/\D/g, '');
  if (waBtn) {
    const msg = `Hi ${CONFIG.RESTAURANT_NAME}! I would like to enquire about a Bulk Order / Catering (per kg rates).`;
    waBtn.href = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`;
  }
  if (callBtn) {
    callBtn.href = `tel:+${phoneDigits}`;
    callBtn.textContent = `📞 Call: ${CONFIG.PHONE_DISPLAY}`;
  }
}

async function initBulkOrdersPage() {
  const lang = getLang();
  await initAppChrome({
    activePage: 'bulk-orders',
    titleOverride: lang === 'hi' ? 'बल्क ऑर्डर' : 'Bulk Orders',
    subtitleOverride: 'Restaurant & Caterers',
    showBack: true,
    backHref: './index.html',
  });

  const poster = document.getElementById('bulkPoster');
  if (poster) {
    poster.insertAdjacentHTML('afterbegin', createCornerOrnaments());
  }

  initContactButtons();

  try {
    const data = await loadMenuData((fresh) => {
      if (Array.isArray(fresh?.bulkOrders) && fresh.bulkOrders.length > 0) {
        renderBulkOrders(fresh.bulkOrders);
      }
    });
    if (Array.isArray(data?.bulkOrders) && data.bulkOrders.length > 0) {
      // Ensure Veg Biryani stays first and fill any missing default photoUrl from data/menu.json
      const res = await fetch('./data/menu.json', { cache: 'no-cache' }).catch(() => null);
      const local = res && res.ok ? await res.json().catch(() => null) : null;
      const localMap = new Map((local?.bulkOrders || []).map((b) => [b.id, b]));
      const merged = data.bulkOrders.map((b) => {
        const ref = localMap.get(b.id);
        return ref && !b.photoUrl && ref.photoUrl ? { ...b, photoUrl: ref.photoUrl } : b;
      });
      merged.sort((a, b) => (a.id === 'bulk-veg-biryani' ? -1 : b.id === 'bulk-veg-biryani' ? 1 : 0));
      renderBulkOrders(merged);
    } else {
      const res = await fetch('./data/menu.json', { cache: 'no-cache' });
      const local = await res.json();
      renderBulkOrders(local?.bulkOrders || []);
    }
  } catch {
    renderBulkOrders([]);
  }
}

initBulkOrdersPage();
