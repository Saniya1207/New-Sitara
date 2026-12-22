import { CONFIG } from '../config.js';
import { initAppChrome, initTableNumber, getTableNumber, escapeHtml } from '../ui.js';
import { loadMenuData, getIstWeekdayKey } from '../data.js';
import { getLang, getDishName, t } from '../i18n.js';
import { subscribe as subscribeCart } from '../cart.js';

const LANG_CHOSEN_KEY = 'ns_lang_chosen_v1';

const CATEGORY_EMOJIS = {
  snacks: '☕',
  veg: '🥘',
  egg: '🍳',
  chicken: '🍗',
  mutton: '🍖',
  roti: '🫓',
  rice: '🍚',
  thali: '🍽️',
  soup: '🥣',
  chinese: '🥢',
};

function renderSpecialRibbon(specials) {
  const ribbonEl = document.getElementById('specialRibbon');
  const dishEl = document.getElementById('specialDishName');
  if (!ribbonEl || !dishEl || !specials) return;

  const dayKey = getIstWeekdayKey();
  const specialDays = ['wednesday', 'friday', 'sunday'];
  if (!specialDays.includes(dayKey) || !specials[dayKey]) {
    ribbonEl.classList.add('hidden');
    return;
  }

  dishEl.textContent = getDishName(specials[dayKey]);
  ribbonEl.classList.remove('hidden');
}

function renderCategories(categories) {
  const gridEl = document.getElementById('categoriesGrid');
  if (!gridEl) return;

  const lang = getLang();
  const sorted = [...(categories || [])].sort((a, b) => (a.order || 99) - (b.order || 99));
  const topSix = sorted.slice(0, 6);

  if (topSix.length === 0) {
    gridEl.innerHTML = '';
    return;
  }

  gridEl.innerHTML = topSix
    .map((cat) => {
      const label = lang === 'hi' && cat.name_hi ? cat.name_hi : cat.name;
      const emoji = CATEGORY_EMOJIS[cat.id] || '🍽️';
      const imgPath = `./img/cat-${encodeURIComponent(cat.id)}.webp`;

      return `
        <a class="cat-tile" href="./menu.html#${encodeURIComponent(cat.id)}">
          <div class="cat-tile-media">
            <img
              class="cat-tile-img"
              src="${imgPath}"
              alt="${escapeHtml(label)}"
              loading="lazy"
            />
            <span class="cat-tile-emoji hidden" aria-hidden="true">${emoji}</span>
          </div>
          <span class="cat-tile-label">${escapeHtml(label)}</span>
        </a>
      `;
    })
    .join('');

  // Fall back cleanly to emoji badge when category .webp photo is not supplied yet
  gridEl.querySelectorAll('.cat-tile-img').forEach((img) => {
    const showFallback = () => {
      img.classList.add('hidden');
      img.nextElementSibling?.classList.remove('hidden');
    };
    if (img.complete && img.naturalWidth === 0) {
      showFallback();
    } else {
      img.addEventListener('error', showFallback);
    }
  });
}

function initWhatsAppLink() {
  const waLink = document.getElementById('homeWaLink');
  if (!waLink) return;
  const tableNo = getTableNumber();
  const msg = tableNo
    ? `Hi ${CONFIG.RESTAURANT_NAME}! I am at Table ${tableNo} and would like to enquire about the menu.`
    : `Hi ${CONFIG.RESTAURANT_NAME}! I would like to enquire about your menu.`;
  waLink.href = `https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(msg)}`;
}

function initFloatingOrderBtn() {
  const btn = document.getElementById('floatingOrderBtn');
  if (!btn) return;
  if (!CONFIG.ORDER_LIST) {
    btn.classList.add('hidden');
    return;
  }
  subscribeCart(({ count, subtotal }) => {
    if (count > 0) {
      btn.classList.remove('hidden');
      btn.textContent = `🛒 ${t('nav.orderList', 'My Order List')} (${count}) • ${CONFIG.CURRENCY}${subtotal}`;
    } else {
      btn.classList.add('hidden');
    }
  });
}

async function initHomePage() {
  initTableNumber();
  try {
    if (!localStorage.getItem(LANG_CHOSEN_KEY)) {
      window.location.replace('./language.html?first=1');
      return;
    }
  } catch {
    // Continue if localStorage is restricted
  }

  await initAppChrome({
    activePage: 'home',
    titleOverride: 'New Sitara',
    subtitleOverride: 'Restaurant & Caterers',
  });

  const taglineEl = document.getElementById('heroTagline');
  if (taglineEl) taglineEl.textContent = CONFIG.TAGLINE;

  initWhatsAppLink();
  initFloatingOrderBtn();

  try {
    const data = await loadMenuData((fresh) => {
      renderSpecialRibbon(fresh?.specials);
      renderCategories(fresh?.categories);
    });
    renderSpecialRibbon(data?.specials);
    renderCategories(data?.categories);
  } catch {
    // Offline fallback already attempted inside loadMenuData
  }
}

initHomePage();
