import { CONFIG } from '../config.js';
import {
  initAppChrome,
  createDietMark,
  openBottomSheet,
  closeBottomSheet,
  showToast,
  createEmptyState,
  escapeHtml,
} from '../ui.js';
import { loadMenuData, isDishVisibleToday } from '../data.js';
import { add as addToCart, subscribe as subscribeCart } from '../cart.js';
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
  popular: '⭐',
};

let menuData = null;
let dietFilter = 'all';
let searchQuery = '';
let renderedCount = 0;
let currentCategories = [];
let sectionObserver = null;
let lazyObserver = null;

/**
 * Normalize text for spelling-tolerant Indian menu search
 * (chilly/chili, manchow/manchaw, kadai/kadhai, biryani/briyani, etc.)
 */
function normalizeSearch(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/chilly|chilli|chili/g, 'chili')
    .replace(/manchow|manchaw|manchu/g, 'manchow')
    .replace(/kadhai|kadai|karahi/g, 'kadai')
    .replace(/briyani|biriyani|biryani/g, 'biryani')
    .replace(/pulav|pulao|pilaf/g, 'pulav')
    .replace(/tandoori|tanduri/g, 'tandoori')
    .replace(/paneer|panir/g, 'paneer')
    .replace(/bhurji|burji/g, 'bhurji')
    .replace(/zeera|jeera/g, 'jeera')
    .replace(/korma|kurma/g, 'korma')
    .replace(/mutton|matan/g, 'mutton')
    .replace(/ph/g, 'f')
    .replace(/kh/g, 'k')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCategoryLabel(cat) {
  const lang = getLang();
  return lang === 'hi' && cat.name_hi ? cat.name_hi : cat.name;
}

function formatPriceText(item) {
  const c = CONFIG.CURRENCY;
  if (item.half != null && item.full != null) {
    return `${t('common.half', 'Half')} ${c}${item.half} · ${t('common.full', 'Full')} ${c}${item.full}`;
  }
  const single = item.full != null ? item.full : item.half;
  return single != null ? `${c}${single}` : 'Price on request';
}

function renderDishCard(item, catId) {
  const notTodaySpecial = !isDishVisibleToday(item);
  const soldOut = item.available === false;
  const hasPrice = item.half != null || item.full != null;
  const icon = CATEGORY_ICONS[catId] || '🍽️';
  const showAdd = CONFIG.ORDER_LIST && !soldOut && !notTodaySpecial && hasPrice;
  const priceText = formatPriceText(item);
  const displayName = getDishName(item);
  const specialDayLabel = notTodaySpecial && item.special_day
    ? `Only on ${item.special_day.charAt(0).toUpperCase() + item.special_day.slice(1)}s`
    : '';

  return `
    <article
      class="dish-card ${soldOut ? 'dish-card--soldout' : ''}"
      data-item-id="${escapeHtml(item.id)}"
      data-cat-id="${escapeHtml(catId)}"
      tabindex="0"
      role="button"
      aria-label="${escapeHtml(displayName)} ${escapeHtml(priceText)}"
    >
      <div class="dish-thumb-wrap">
        ${item.photoUrl
          ? `<img class="dish-thumb-img" src="${escapeHtml(item.photoUrl)}" alt="${escapeHtml(displayName)}" loading="lazy" />
             <span class="dish-thumb-icon hidden" aria-hidden="true">${icon}</span>`
          : `<span class="dish-thumb-icon" aria-hidden="true">${icon}</span>`
        }
      </div>

      <div class="dish-info">
        <div class="dish-title-row">
          ${createDietMark(item.type)}
          <span class="dish-name">${escapeHtml(displayName)}</span>
          ${item.popular ? `<span class="dish-badge dish-badge--popular">★ ${escapeHtml(t('common.popular', 'Popular'))}</span>` : ''}
          ${soldOut ? `<span class="dish-badge dish-badge--soldout">${escapeHtml(t('common.soldOut', 'Sold Out'))}</span>` : ''}
        </div>
        ${item.description ? `<p class="dish-desc">${escapeHtml(item.description)}</p>` : ''}
        <div class="dish-price-row">${escapeHtml(priceText)}</div>
      </div>

      ${showAdd
        ? `<button type="button" class="dish-add-btn" data-add-id="${escapeHtml(item.id)}" aria-label="Add ${escapeHtml(displayName)} to order list">+</button>`
        : (specialDayLabel
            ? `<span class="dish-day-pill">${escapeHtml(specialDayLabel)}</span>`
            : '')
      }
    </article>
  `;
}

function buildCategorySectionHtml(cat) {
  const icon = CATEGORY_ICONS[cat.id] || '🍽️';
  const label = getCategoryLabel(cat);
  return `
    <section class="menu-category-section" id="${escapeHtml(cat.id)}" data-cat-section="${escapeHtml(cat.id)}">
      <h2 class="section-heading">${icon} ${escapeHtml(label)}</h2>
      <div class="menu-category-list">
        ${cat.filteredItems.map((item) => renderDishCard(item, item._catId || cat.id)).join('')}
      </div>
    </section>
  `;
}

function attachThumbFallbacks(container) {
  container.querySelectorAll('.dish-thumb-img').forEach((img) => {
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

function setupCategorySpy() {
  if (sectionObserver) sectionObserver.disconnect();
  const chipsContainer = document.getElementById('catNavScroll');
  if (!chipsContainer) return;

  sectionObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries.find((e) => e.isIntersecting);
      if (!visible) return;
      const catId = visible.target.getAttribute('data-cat-section');
      chipsContainer.querySelectorAll('.cat-pill').forEach((pill) => {
        const isActive = pill.getAttribute('data-cat-id') === catId;
        pill.classList.toggle('active', isActive);
        if (isActive) {
          pill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      });
    },
    { rootMargin: '-150px 0px -65% 0px', threshold: 0.01 }
  );

  document.querySelectorAll('[data-cat-section]').forEach((sec) => sectionObserver.observe(sec));
}

function appendNextCategories(count = 3) {
  const container = document.getElementById('menuCategoriesContainer');
  if (!container || renderedCount >= currentCategories.length) return;

  const slice = currentCategories.slice(renderedCount, renderedCount + count);
  const html = slice.map(buildCategorySectionHtml).join('');
  const sentinel = document.getElementById('lazySentinel');
  if (sentinel) {
    sentinel.insertAdjacentHTML('beforebegin', html);
  } else {
    container.insertAdjacentHTML('beforeend', html);
  }
  renderedCount += slice.length;
  attachThumbFallbacks(container);
  setupCategorySpy();

  if (renderedCount >= currentCategories.length && sentinel) {
    sentinel.remove();
    lazyObserver?.disconnect();
  }
}

function renderCategoryChips(categories) {
  const chipsEl = document.getElementById('catNavScroll');
  if (!chipsEl) return;

  chipsEl.innerHTML = categories
    .map((cat, idx) => {
      const icon = CATEGORY_ICONS[cat.id] || '🍽️';
      const label = getCategoryLabel(cat);
      return `<button type="button" class="cat-pill ${idx === 0 ? 'active' : ''}" data-cat-id="${escapeHtml(cat.id)}">${icon} ${escapeHtml(label)}</button>`;
    })
    .join('');

  chipsEl.querySelectorAll('.cat-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-cat-id');
      jumpToCategory(targetId);
    });
  });
}

function jumpToCategory(catId) {
  if (!catId) return;
  // Ensure target category is rendered if lazy rendering hasn't reached it yet
  const targetIdx = currentCategories.findIndex((c) => c.id === catId);
  if (targetIdx >= renderedCount) {
    appendNextCategories(targetIdx - renderedCount + 1);
  }
  const el = document.getElementById(catId);
  if (el) {
    history.replaceState(null, '', `#${encodeURIComponent(catId)}`);
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function renderMenu() {
  const container = document.getElementById('menuCategoriesContainer');
  if (!container || !menuData) return;

  const normQuery = normalizeSearch(searchQuery);
  const sortedCats = [...(menuData.categories || [])].sort((a, b) => (a.order || 99) - (b.order || 99));

  currentCategories = sortedCats
    .map((cat) => {
      const catNorm = normalizeSearch(cat.name);
      const items = (cat.items || []).filter((item) => {
        if (dietFilter !== 'all' && item.type !== dietFilter) return false;
        if (!normQuery) return true;
        const hiName = getDishName(item);
        const itemNorm = normalizeSearch(`${item.name} ${item.description || ''}`);
        return itemNorm.includes(normQuery) || catNorm.includes(normQuery) || hiName.includes(searchQuery.trim());
      });
      return { ...cat, filteredItems: items };
    })
    .filter((cat) => cat.filteredItems.length > 0);

  // Build virtual "Popular Dishes" section at the very top from items marked popular:true by admin
  const popularItems = [];
  for (const cat of sortedCats) {
    for (const item of cat.items || []) {
      if (!item.popular) continue;
      if (dietFilter !== 'all' && item.type !== dietFilter) continue;
      if (normQuery) {
        const hiName = getDishName(item);
        const itemNorm = normalizeSearch(`${item.name} ${item.description || ''}`);
        const catNorm = normalizeSearch(cat.name);
        if (!itemNorm.includes(normQuery) && !catNorm.includes(normQuery) && !hiName.includes(searchQuery.trim())) {
          continue;
        }
      }
      popularItems.push({ ...item, _catId: cat.id });
    }
  }
  if (popularItems.length > 0) {
    currentCategories.unshift({
      id: 'popular',
      name: 'Popular Dishes',
      name_hi: 'लोकप्रिय व्यंजन',
      filteredItems: popularItems,
    });
  }

  renderCategoryChips(currentCategories);
  renderedCount = 0;

  if (currentCategories.length === 0) {
    container.innerHTML = createEmptyState(
      t('menu.noResults', 'No dishes match your search.'),
      '',
      `<button type="button" class="btn btn--gold" id="resetFiltersBtn">${escapeHtml(t('menu.resetFilters', 'Show All Dishes'))}</button>`
    );
    document.getElementById('resetFiltersBtn')?.addEventListener('click', () => {
      dietFilter = 'all';
      searchQuery = '';
      const input = document.getElementById('menuSearchInput');
      if (input) input.value = '';
      document.getElementById('menuSearchClear')?.classList.add('hidden');
      document.querySelectorAll('.diet-chip').forEach((c) => c.classList.toggle('active', c.dataset.diet === 'all'));
      renderMenu();
    });
    return;
  }

  // Render first 3 categories immediately for instant paint, then stream the rest in rAF batches
  container.innerHTML = '';
  const initialBatch = normQuery || dietFilter !== 'all' ? currentCategories.length : 3;
  appendNextCategories(initialBatch);

  const scheduleRemaining = () => {
    if (renderedCount >= currentCategories.length) return;
    requestAnimationFrame(() => {
      appendNextCategories(3);
      if (renderedCount < currentCategories.length) {
        scheduleRemaining();
      }
    });
  };
  scheduleRemaining();
}

function findItemById(itemId) {
  for (const cat of menuData?.categories || []) {
    const found = (cat.items || []).find((i) => i.id === itemId);
    if (found) return found;
  }
  return null;
}

function openPortionSheet(item) {
  let selectedSize = 'full';
  let qty = 1;
  const c = CONFIG.CURRENCY;

  const sheet = openBottomSheet(`
    <h3 class="sheet-dish-title">${escapeHtml(getDishName(item))}</h3>
    <div class="sheet-size-options">
      <button type="button" class="sheet-size-btn" data-size="half">
        <span>${escapeHtml(t('common.half', 'Half'))}</span>
        <strong>${c}${item.half}</strong>
      </button>
      <button type="button" class="sheet-size-btn selected" data-size="full">
        <span>${escapeHtml(t('common.full', 'Full'))}</span>
        <strong>${c}${item.full}</strong>
      </button>
    </div>
    <div class="sheet-qty-row">
      <span style="font-weight:600;">Quantity</span>
      <div class="qty-stepper">
        <button type="button" class="qty-stepper-btn" id="sheetQtyMinus" aria-label="Decrease quantity">−</button>
        <span class="qty-stepper-val" id="sheetQtyVal">1</span>
        <button type="button" class="qty-stepper-btn" id="sheetQtyPlus" aria-label="Increase quantity">+</button>
      </div>
    </div>
    <button type="button" class="btn btn--gold btn--block" id="sheetAddBtn">
      ${escapeHtml(t('dish.addToOrder', 'Add to Order'))} • ${c}${item.full}
    </button>
  `);

  const addBtn = sheet.querySelector('#sheetAddBtn');
  const qtyVal = sheet.querySelector('#sheetQtyVal');
  const updateCta = () => {
    const unitPrice = selectedSize === 'half' ? item.half : item.full;
    if (qtyVal) qtyVal.textContent = String(qty);
    if (addBtn) addBtn.textContent = `${t('dish.addToOrder', 'Add to Order')} • ${c}${unitPrice * qty}`;
  };

  sheet.querySelectorAll('.sheet-size-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedSize = btn.getAttribute('data-size');
      sheet.querySelectorAll('.sheet-size-btn').forEach((b) => b.classList.toggle('selected', b === btn));
      updateCta();
    });
  });

  sheet.querySelector('#sheetQtyMinus')?.addEventListener('click', () => {
    qty = Math.max(1, qty - 1);
    updateCta();
  });
  sheet.querySelector('#sheetQtyPlus')?.addEventListener('click', () => {
    qty += 1;
    updateCta();
  });
  addBtn?.addEventListener('click', () => {
    const price = selectedSize === 'half' ? item.half : item.full;
    addToCart(
      {
        itemId: item.id,
        name: item.name,
        size: selectedSize,
        price,
        type: item.type,
        photoUrl: item.photoUrl || '',
      },
      qty
    );
    closeBottomSheet();
    showToast(t('menu.addedToast', 'Added'));
  });
}

function wireEvents() {
  const searchInput = document.getElementById('menuSearchInput');
  const clearBtn = document.getElementById('menuSearchClear');

  searchInput?.addEventListener('input', (e) => {
    searchQuery = e.target.value || '';
    clearBtn?.classList.toggle('hidden', !searchQuery);
    renderMenu();
  });

  clearBtn?.addEventListener('click', () => {
    searchQuery = '';
    if (searchInput) searchInput.value = '';
    clearBtn.classList.add('hidden');
    renderMenu();
    searchInput?.focus();
  });

  document.querySelectorAll('.diet-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      dietFilter = btn.getAttribute('data-diet') || 'all';
      document.querySelectorAll('.diet-chip').forEach((b) => b.classList.toggle('active', b === btn));
      renderMenu();
    });
  });

  // Event delegation on dish cards & "+" buttons
  const container = document.getElementById('menuCategoriesContainer');
  container?.addEventListener('click', (e) => {
    const addBtn = e.target.closest('[data-add-id]');
    if (addBtn) {
      e.stopPropagation();
      const item = findItemById(addBtn.getAttribute('data-add-id'));
      if (!item || item.available === false || !isDishVisibleToday(item)) return;

      if (item.half != null && item.full != null) {
        openPortionSheet(item);
      } else {
        const size = item.full != null ? 'full' : 'half';
        const price = item.full != null ? item.full : item.half;
        addToCart({
          itemId: item.id,
          name: item.name,
          size,
          price,
          type: item.type,
          photoUrl: item.photoUrl || '',
        });
        showToast(t('menu.addedToast', 'Added'));
      }
      return;
    }

    const card = e.target.closest('.dish-card');
    if (card) {
      const id = card.getAttribute('data-item-id');
      if (id) window.location.href = `./dish.html?id=${encodeURIComponent(id)}`;
    }
  });

  container?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.dish-card');
      if (card && !e.target.closest('[data-add-id]')) {
        e.preventDefault();
        const id = card.getAttribute('data-item-id');
        if (id) window.location.href = `./dish.html?id=${encodeURIComponent(id)}`;
      }
    }
  });
}

function initStickyOrderBar() {
  const bar = document.getElementById('orderStickyBar');
  const summaryEl = document.getElementById('orderStickySummary');
  if (!bar || !summaryEl) return;

  if (!CONFIG.ORDER_LIST) {
    bar.classList.add('hidden');
    return;
  }

  subscribeCart(({ count, subtotal }) => {
    if (count > 0) {
      bar.classList.remove('hidden');
      const label = count === 1 ? '1 item' : `${count} items`;
      summaryEl.textContent = `View Order List (${label}) · ${CONFIG.CURRENCY}${subtotal}`;
    } else {
      bar.classList.add('hidden');
    }
  });
}

async function initMenuPage() {
  await initAppChrome({
    activePage: 'menu',
    titleOverride: 'New Sitara',
    subtitleOverride: 'Restaurant & Caterers',
  });

  wireEvents();
  initStickyOrderBar();

  try {
    menuData = await loadMenuData((fresh) => {
      menuData = fresh;
      renderMenu();
    });
    renderMenu();

    // Jump to #categoryId if present in URL hash
    const hash = decodeURIComponent((window.location.hash || '').replace(/^#/, ''));
    if (hash) {
      requestAnimationFrame(() => jumpToCategory(hash));
    }
  } catch {
    const container = document.getElementById('menuCategoriesContainer');
    if (container) {
      container.innerHTML = createEmptyState('Unable to load menu', 'Please check your connection and try again.');
    }
  }
}

initMenuPage();
