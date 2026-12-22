import { CONFIG } from '../config.js';
import {
  initAppChrome,
  createDietMark,
  createEmptyState,
  showToast,
  escapeHtml,
} from '../ui.js';
import { loadMenuData, findDishById, isDishVisibleToday } from '../data.js';
import { add as addToCart } from '../cart.js';
import { getLang, getDishName, t } from '../i18n.js';

const CATEGORY_ICONS = {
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
  grills: '🔥',
  momos: '🥟',
  desserts: '🍮',
};

function getDietLabel(type) {
  if (type === 'nonveg') return t('common.nonveg', 'Non-Veg');
  if (type === 'egg') return t('common.egg', 'Egg');
  return t('common.veg', 'Veg');
}

function renderNotFound(container, footer) {
  if (footer) footer.classList.add('hidden');
  container.innerHTML = `
    <div style="padding:24px 16px;">
      ${createEmptyState(
        'Dish not found',
        'This dish may have been removed or the link is invalid.',
        `<a class="btn btn--gold" href="./menu.html">${escapeHtml(t('order.browseMenu', 'Back to Menu'))}</a>`
      )}
    </div>
  `;
}

function renderDish(container, footer, dish, category) {
  const lang = getLang();
  const catName = lang === 'hi' && category.name_hi ? category.name_hi : category.name;
  const icon = CATEGORY_ICONS[category.id] || '🍽️';
  const hasBoth = dish.half != null && dish.full != null;
  const hasPrice = dish.half != null || dish.full != null;
  const notTodaySpecial = !isDishVisibleToday(dish);
  const soldOut = dish.available === false || notTodaySpecial || !hasPrice;

  let selectedSize = hasBoth ? 'full' : (dish.full != null ? 'full' : 'half');
  let qty = 1;

  const getUnitPrice = () => {
    if (selectedSize === 'half' && dish.half != null) return dish.half;
    return dish.full != null ? dish.full : dish.half || 0;
  };

  const displayName = getDishName(dish);
  document.title = `${displayName} — ${CONFIG.RESTAURANT_NAME}`;

  const descText = dish.description || t('dish.noDescription', 'Prepared fresh with authentic spices and quality ingredients.');
  const c = CONFIG.CURRENCY;

  container.innerHTML = `
    <div class="dish-hero-media">
      <a class="dish-floating-back" href="./menu.html#${encodeURIComponent(category.id)}" aria-label="Back to menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </a>
      ${dish.photoUrl
        ? `<img class="dish-hero-img" id="dishHeroImg" src="${escapeHtml(dish.photoUrl)}" alt="${escapeHtml(displayName)}" />
           <div class="dish-hero-fallback hidden" id="dishHeroFallback">
             <span class="dish-hero-emoji" aria-hidden="true">${icon}</span>
             <span class="dish-hero-cat">${escapeHtml(catName)}</span>
           </div>`
        : `<div class="dish-hero-fallback">
             <span class="dish-hero-emoji" aria-hidden="true">${icon}</span>
             <span class="dish-hero-cat">${escapeHtml(catName)}</span>
           </div>`
      }
    </div>

    <section class="dish-sheet">
      <h1 class="dish-detail-title">${escapeHtml(displayName)}</h1>
      <p class="dish-detail-tagline">${escapeHtml(catName)}${dish.popular ? ` • ★ ${escapeHtml(t('common.popular', 'Popular'))}` : ''}</p>

      <div class="dish-price-banner">
        <span class="dish-detail-price" id="dishPriceDisplay">
          ${!hasPrice
            ? 'Price on request'
            : (!CONFIG.ORDER_LIST && hasBoth
                ? `${escapeHtml(t('common.half', 'Half'))} ${c}${dish.half} · ${escapeHtml(t('common.full', 'Full'))} ${c}${dish.full}`
                : `${c}${getUnitPrice()}`)
          }
        </span>
      </div>

      ${CONFIG.ORDER_LIST && hasBoth && !soldOut ? `
        <div class="size-pills-wrap" role="group" aria-label="${escapeHtml(t('dish.selectSize', 'Select Portion'))}">
          <button type="button" class="size-pill-btn" data-size="half">${escapeHtml(t('common.half', 'Half'))} ${c}${dish.half}</button>
          <button type="button" class="size-pill-btn active" data-size="full">${escapeHtml(t('common.full', 'Full'))} ${c}${dish.full}</button>
        </div>
      ` : ''}

      ${CONFIG.ORDER_LIST && !soldOut ? `
        <div class="dish-stepper-wrap">
          <div class="qty-stepper">
            <button type="button" class="qty-stepper-btn" id="qtyMinusBtn" aria-label="Decrease quantity">−</button>
            <span class="qty-stepper-val" id="qtyVal">1</span>
            <button type="button" class="qty-stepper-btn" id="qtyPlusBtn" aria-label="Increase quantity">+</button>
          </div>
        </div>
      ` : ''}

      <div class="dish-divider"></div>

      <h2 class="dish-meta-label" data-i18n="dish.description">${escapeHtml(t('dish.description', 'Description'))}</h2>
      <p class="dish-meta-text">${escapeHtml(descText)}</p>
      ${dish.note ? `<p class="dish-note">${escapeHtml(dish.note)}</p>` : ''}

      <h2 class="dish-meta-label" data-i18n="dish.availableIn">${escapeHtml(t('dish.availableIn', 'Available in:'))}</h2>
      <div class="dish-diet-row">
        ${createDietMark(dish.type)}
        <span>${escapeHtml(getDietLabel(dish.type))}</span>
      </div>
    </section>
  `;

  // Image fallback if photoUrl fails to load
  const heroImg = document.getElementById('dishHeroImg');
  if (heroImg) {
    const showFallback = () => {
      heroImg.classList.add('hidden');
      document.getElementById('dishHeroFallback')?.classList.remove('hidden');
    };
    if (heroImg.complete && heroImg.naturalWidth === 0) {
      showFallback();
    } else {
      heroImg.addEventListener('error', showFallback);
    }
  }

  // Footer CTA
  if (!CONFIG.ORDER_LIST) {
    footer.classList.add('hidden');
    return;
  }

  footer.classList.remove('hidden');
  const addBtn = document.getElementById('addToOrderBtn');

  if (soldOut) {
    if (addBtn) {
      addBtn.disabled = true;
      addBtn.className = 'btn btn--block btn--disabled';
      if (!hasPrice) {
        addBtn.textContent = 'Price available at counter';
      } else if (notTodaySpecial && dish.special_day) {
        const dayCap = dish.special_day.charAt(0).toUpperCase() + dish.special_day.slice(1);
        addBtn.textContent = `Available only on ${dayCap}s`;
      } else {
        addBtn.textContent = 'Currently unavailable';
      }
    }
    return;
  }

  const updateUI = () => {
    const unit = getUnitPrice();
    const priceEl = document.getElementById('dishPriceDisplay');
    const qtyEl = document.getElementById('qtyVal');
    if (priceEl) priceEl.textContent = `${c}${unit}`;
    if (qtyEl) qtyEl.textContent = String(qty);
    if (addBtn) {
      addBtn.innerHTML = `🛒 <span>${escapeHtml(t('dish.addToOrder', 'Add to Order'))} • ${c}${unit * qty}</span>`;
    }
  };

  container.querySelectorAll('.size-pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSize = btn.getAttribute('data-size');
      container.querySelectorAll('.size-pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
      updateUI();
    });
  });

  document.getElementById('qtyMinusBtn')?.addEventListener('click', () => {
    qty = Math.max(1, qty - 1);
    updateUI();
  });

  document.getElementById('qtyPlusBtn')?.addEventListener('click', () => {
    qty += 1;
    updateUI();
  });

  addBtn?.addEventListener('click', () => {
    addToCart(
      {
        itemId: dish.id,
        name: dish.name,
        size: selectedSize,
        price: getUnitPrice(),
        type: dish.type,
        photoUrl: dish.photoUrl || '',
      },
      qty
    );
    showToast(t('menu.addedToast', 'Added to My Order List'));
    setTimeout(() => {
      window.location.href = `./menu.html#${encodeURIComponent(category.id)}`;
    }, 450);
  });

  updateUI();
}

async function initDishPage() {
  await initAppChrome({
    activePage: 'menu',
    titleOverride: 'New Sitara',
    subtitleOverride: 'Restaurant & Caterers',
    showBack: true,
    backHref: './menu.html',
  });

  const container = document.getElementById('dishDetailContainer');
  const footer = document.getElementById('dishStickyFooter');
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const itemId = (params.get('id') || '').trim();

  try {
    const menuData = await loadMenuData();
    const match = findDishById(menuData, itemId);
    if (!match) {
      renderNotFound(container, footer);
      return;
    }
    renderDish(container, footer, match.dish, match.category);
  } catch {
    renderNotFound(container, footer);
  }
}

initDishPage();
