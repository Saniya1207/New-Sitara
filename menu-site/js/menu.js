(function () {
  'use strict';

  const FIRESTORE_URL =
    'https://firestore.googleapis.com/v1/projects/new-sitara-e2669/databases/(default)/documents/menu/main';
  const CACHE_KEY = 'ns_menu_cache_v1';
  const LANG_KEY = 'ns_menu_lang_v1';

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
  };

  const I18N = {
    en: {
      vegNonVeg: 'Veg / Non-Veg',
      whatsapp: 'WhatsApp',
      filterAll: 'All',
      filterVeg: 'Veg',
      filterNonVeg: 'Non-Veg',
      filterEgg: 'Egg',
      popularTitle: 'Popular Dishes',
      noResults: 'No dishes match your search.',
      resetFilters: 'Show All Dishes',
      callOrWa: 'Call / WhatsApp:',
      priceNote: 'Prices are in INR (₹). Tap any price to build your order list.',
      viewOrder: 'My Order',
      myOrderTitle: 'My Order List',
      estimatedTotal: 'Estimated Total',
      showWaiter: 'Show to Waiter',
      sendWhatsapp: 'Send on WhatsApp',
      clearOrder: 'Clear List',
      waiterOrderTitle: 'Order Summary',
      backToMenu: 'Back to Menu',
      half: 'Half',
      full: 'Full',
      soldOut: 'Sold Out',
      popular: 'Popular',
      special: 'Special',
      todaySpecial: "Today's Special:",
      table: 'Table',
      searchPlaceholder: 'Search dishes (e.g. Biryani, Paneer, Chilly)…',
      langBtn: 'हिन्दी',
      itemsCount: (n) => `${n} ${n === 1 ? 'item' : 'items'}`,
    },
    hi: {
      vegNonVeg: 'वेज / नॉन-वेज',
      whatsapp: 'व्हाट्सएप',
      filterAll: 'सभी',
      filterVeg: 'वेज',
      filterNonVeg: 'नॉन-वेज',
      filterEgg: 'अंडा',
      popularTitle: 'लोकप्रिय व्यंजन',
      noResults: 'कोई व्यंजन नहीं मिला।',
      resetFilters: 'सभी व्यंजन दिखाएं',
      callOrWa: 'कॉल / व्हाट्सएप:',
      priceNote: 'कीमतें रुपये (₹) में हैं। ऑर्डर लिस्ट बनाने के लिए कीमत पर टैप करें।',
      viewOrder: 'मेरा ऑर्डर',
      myOrderTitle: 'मेरा ऑर्डर लिस्ट',
      estimatedTotal: 'अनुमानित कुल',
      showWaiter: 'वेटर को दिखाएं',
      sendWhatsapp: 'व्हाट्सएप पर भेजें',
      clearOrder: 'लिस्ट साफ़ करें',
      waiterOrderTitle: 'ऑर्डर सारांश',
      backToMenu: 'मेनू पर वापस जाएं',
      half: 'हाफ',
      full: 'फुल',
      soldOut: 'उपलब्ध नहीं',
      popular: 'लोकप्रिय',
      special: 'स्पेशल',
      todaySpecial: 'आज का स्पेशल:',
      table: 'टेबल',
      searchPlaceholder: 'डिश खोजें (जैसे Biryani, Paneer, Chilly)…',
      langBtn: 'English',
      itemsCount: (n) => `${n} आइटम`,
    },
  };

  let menuData = null;
  let lang = localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en';
  let dietFilter = 'all';
  let searchQuery = '';
  const cart = new Map(); // key: `${itemId}::${size}` -> { itemId, name, size, price, qty }
  let categoryObserver = null;

  const params = new URLSearchParams(window.location.search);
  const rawTable = (params.get('table') || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const tableNumber = rawTable || '';

  // DOM refs
  const restaurantNameEl = document.getElementById('restaurantName');
  const tableBadgeEl = document.getElementById('tableBadge');
  const langToggleBtn = document.getElementById('langToggle');
  const langLabelEl = document.getElementById('langLabel');
  const headerWaBtn = document.getElementById('headerWaBtn');
  const specialRibbon = document.getElementById('specialRibbon');
  const specialLabelEl = document.getElementById('specialLabel');
  const specialDishEl = document.getElementById('specialDish');
  const searchInput = document.getElementById('searchInput');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  const catChipsEl = document.getElementById('catChips');
  const popularSection = document.getElementById('popularSection');
  const popularStrip = document.getElementById('popularStrip');
  const menuCategoriesEl = document.getElementById('menuCategories');
  const emptyStateEl = document.getElementById('emptyState');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');
  const footerBrandEl = document.getElementById('footerBrand');
  const footerAddressEl = document.getElementById('footerAddress');
  const footerTimingsEl = document.getElementById('footerTimings');
  const footerPhoneLink = document.getElementById('footerPhoneLink');
  const fabWhatsapp = document.getElementById('fabWhatsapp');
  const orderBar = document.getElementById('orderBar');
  const orderCountEl = document.getElementById('orderCount');
  const orderTotalEl = document.getElementById('orderTotal');
  const viewOrderBtn = document.getElementById('viewOrderBtn');
  const orderModal = document.getElementById('orderModal');
  const orderModalTable = document.getElementById('orderModalTable');
  const orderItemsList = document.getElementById('orderItemsList');
  const orderModalTotal = document.getElementById('orderModalTotal');
  const closeOrderModalBtn = document.getElementById('closeOrderModalBtn');
  const showWaiterBtn = document.getElementById('showWaiterBtn');
  const sendWaOrderBtn = document.getElementById('sendWaOrderBtn');
  const clearOrderBtn = document.getElementById('clearOrderBtn');
  const waiterScreen = document.getElementById('waiterScreen');
  const waiterTableBadge = document.getElementById('waiterTableBadge');
  const waiterList = document.getElementById('waiterList');
  const waiterTotal = document.getElementById('waiterTotal');
  const closeWaiterBtn = document.getElementById('closeWaiterBtn');

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  function getWeekdayIST() {
    try {
      return new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        weekday: 'long',
      })
        .format(new Date())
        .toLowerCase();
    } catch (_) {
      const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      return days[new Date().getDay()];
    }
  }

  function normalizeSearch(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/chilly|chili/g, 'chilli')
      .replace(/manchaw/g, 'manchow')
      .replace(/kadhai/g, 'kadai')
      .replace(/biriyani/g, 'biryani')
      .replace(/omelette|omlette/g, 'omlet')
      .replace(/pulao/g, 'pulav')
      .replace(/panir/g, 'paneer')
      .replace(/keema/g, 'kheema')
      .replace(/shezwan/g, 'schezwan')
      .replace(/chappati/g, 'chapati')
      .replace(/parotta/g, 'paratha')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function fromFirestoreValue(val) {
    if (!val || typeof val !== 'object') return null;
    if ('stringValue' in val) return val.stringValue;
    if ('integerValue' in val) return Number(val.integerValue);
    if ('doubleValue' in val) return Number(val.doubleValue);
    if ('booleanValue' in val) return Boolean(val.booleanValue);
    if ('nullValue' in val) return null;
    if ('timestampValue' in val) return Date.parse(val.timestampValue) || Date.now();
    if ('arrayValue' in val) {
      return (val.arrayValue.values || []).map(fromFirestoreValue);
    }
    if ('mapValue' in val) {
      const out = {};
      const fields = val.mapValue.fields || {};
      for (const [k, v] of Object.entries(fields)) {
        out[k] = fromFirestoreValue(v);
      }
      return out;
    }
    return null;
  }

  function parseFirestoreDoc(docJson) {
    if (!docJson || !docJson.fields) return null;
    return fromFirestoreValue({ mapValue: { fields: docJson.fields } });
  }

  function makeEl(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, String(v));
        }
      }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const c of list) {
      if (c === undefined || c === null || c === false) continue;
      if (c instanceof Node) node.appendChild(c);
      else node.appendChild(document.createTextNode(String(c)));
    }
    return node;
  }

  function matchesDiet(item) {
    if (dietFilter === 'all') return true;
    if (dietFilter === 'veg') return item.type === 'veg';
    if (dietFilter === 'nonveg') return item.type === 'nonveg' || item.type === 'egg';
    if (dietFilter === 'egg') return item.type === 'egg';
    return true;
  }

  function matchesQuery(item, qNorm) {
    if (!qNorm) return true;
    const hay = normalizeSearch(`${item.name} ${item.description || ''} ${item.note || ''}`);
    return hay.includes(qNorm);
  }

  function applyTranslations() {
    document.documentElement.lang = lang;
    langLabelEl.textContent = t('langBtn');
    searchInput.placeholder = t('searchPlaceholder');
    specialLabelEl.textContent = t('todaySpecial');
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    if (tableNumber) {
      tableBadgeEl.textContent = `${t('table')} ${tableNumber}`;
      tableBadgeEl.classList.remove('hidden');
    } else {
      tableBadgeEl.classList.add('hidden');
    }
  }

  function renderHeaderAndFooter() {
    if (!menuData) return;
    const rest = menuData.restaurant || {};
    const name = rest.name || 'New Sitara Restaurant & Caterers';
    const waNum = String(rest.whatsapp || '918830535029').replace(/\D/g, '');
    const phoneDisp = rest.phone_display || '88305 35029';
    const waUrl = `https://wa.me/${waNum}`;

    restaurantNameEl.textContent = name;
    footerBrandEl.textContent = name;
    footerAddressEl.textContent = rest.address || rest.city || 'Nallasopara, Mumbai';
    footerTimingsEl.textContent = rest.timings || 'Open Daily • 7:00 AM – 11:30 PM';
    footerPhoneLink.textContent = phoneDisp;
    footerPhoneLink.href = `tel:+${waNum}`;
    headerWaBtn.href = waUrl;
    fabWhatsapp.href = waUrl;

    const today = getWeekdayIST();
    const specialDish = menuData.specials && menuData.specials[today];
    if (specialDish) {
      specialDishEl.textContent = specialDish;
      specialRibbon.classList.remove('hidden');
    } else {
      specialRibbon.classList.add('hidden');
    }
  }

  function addToCart(item, size, price) {
    if (item.available === false || price === null || price === undefined) return;
    const key = `${item.id || item.name}::${size}`;
    const existing = cart.get(key);
    if (existing) {
      existing.qty += 1;
    } else {
      cart.set(key, {
        itemId: item.id || item.name,
        name: item.name,
        size,
        price: Number(price),
        qty: 1,
      });
    }
    updateCartUI();
    renderMenuBody();
  }

  function changeCartQty(key, delta) {
    const entry = cart.get(key);
    if (!entry) return;
    entry.qty += delta;
    if (entry.qty <= 0) cart.delete(key);
    updateCartUI();
    renderOrderModalItems();
    renderMenuBody();
  }

  function getCartTotals() {
    let count = 0;
    let total = 0;
    for (const entry of cart.values()) {
      count += entry.qty;
      total += entry.qty * entry.price;
    }
    return { count, total };
  }

  function buildWhatsAppOrderUrl() {
    const waNum = String(menuData?.restaurant?.whatsapp || '918830535029').replace(/\D/g, '');
    const lines = [];
    lines.push(`*New Sitara Restaurant & Caterers*`);
    if (tableNumber) lines.push(`*Table:* ${tableNumber}`);
    lines.push('');
    for (const entry of cart.values()) {
      const sizeLabel = entry.size === 'single' ? '' : ` (${entry.size === 'half' ? 'Half' : 'Full'})`;
      lines.push(`• ${entry.name}${sizeLabel} × ${entry.qty} = ₹${entry.qty * entry.price}`);
    }
    const { total } = getCartTotals();
    lines.push('');
    lines.push(`*Estimated Total: ₹${total}*`);
    return `https://wa.me/${waNum}?text=${encodeURIComponent(lines.join('\n'))}`;
  }

  function updateCartUI() {
    const { count, total } = getCartTotals();
    if (count > 0) {
      orderCountEl.textContent = I18N[lang].itemsCount(count);
      orderTotalEl.textContent = `₹${total}`;
      orderBar.classList.remove('hidden');
      fabWhatsapp.classList.add('hidden');
    } else {
      orderBar.classList.add('hidden');
      fabWhatsapp.classList.remove('hidden');
      orderModal.classList.add('hidden');
    }
  }

  function renderOrderModalItems() {
    orderItemsList.innerHTML = '';
    const { total } = getCartTotals();
    orderModalTable.textContent = tableNumber ? `${t('table')} ${tableNumber}` : 'Dine-in / Takeaway';
    orderModalTotal.textContent = `₹${total}`;
    sendWaOrderBtn.href = buildWhatsAppOrderUrl();

    for (const [key, entry] of cart.entries()) {
      const sizeLabel = entry.size === 'single' ? '' : ` (${t(entry.size)})`;
      const row = makeEl('div', { className: 'order-row' }, [
        makeEl('div', { className: 'order-row-info' }, [
          makeEl('div', { className: 'order-row-name' }, `${entry.name}${sizeLabel}`),
          makeEl('div', { className: 'order-row-meta' }, `₹${entry.price} × ${entry.qty} = ₹${entry.price * entry.qty}`),
        ]),
        makeEl('div', { className: 'order-qty-ctrl' }, [
          makeEl('button', { type: 'button', className: 'qty-btn', 'aria-label': 'Decrease quantity', onClick: () => changeCartQty(key, -1) }, '−'),
          makeEl('span', { className: 'qty-val' }, String(entry.qty)),
          makeEl('button', { type: 'button', className: 'qty-btn', 'aria-label': 'Increase quantity', onClick: () => changeCartQty(key, 1) }, '+'),
        ]),
      ]);
      orderItemsList.appendChild(row);
    }
  }

  function createPricePill(item, size, price) {
    const key = `${item.id || item.name}::${size}`;
    const inCart = cart.get(key);
    const label = size === 'single' ? '' : t(size);
    const btn = makeEl(
      'button',
      {
        type: 'button',
        className: `price-pill${inCart ? ' in-cart' : ''}`,
        disabled: item.available === false,
        onClick: () => addToCart(item, size, price),
        'aria-label': `Add ${item.name} ${label} ₹${price} to order`,
      },
      [
        label ? makeEl('span', { className: 'price-size' }, label) : null,
        makeEl('span', { className: 'price-amt' }, `₹${price}`),
        inCart ? makeEl('span', { className: 'pill-qty' }, `×${inCart.qty}`) : null,
      ]
    );
    return btn;
  }

  function createItemCard(item, catId, todayWeekday) {
    const soldOut = item.available === false;
    const isTodaySpecial = item.special_day && item.special_day.toLowerCase() === todayWeekday;

    const thumb = makeEl(
      'div',
      { className: 'item-thumb', 'aria-hidden': 'true' },
      item.photoUrl
        ? makeEl('img', { src: item.photoUrl, alt: item.name, loading: 'lazy' })
        : CATEGORY_ICONS[catId] || '🍽️'
    );

    const badges = [];
    if (isTodaySpecial) badges.push(makeEl('span', { className: 'badge-tag badge-special' }, `★ ${t('special')}`));
    if (item.popular) badges.push(makeEl('span', { className: 'badge-tag badge-popular' }, t('popular')));
    if (item.note) badges.push(makeEl('span', { className: 'badge-tag badge-note' }, item.note));

    const pricePills = [];
    if (item.half !== null && item.half !== undefined) {
      pricePills.push(createPricePill(item, 'half', item.half));
      if (item.full !== null && item.full !== undefined) {
        pricePills.push(createPricePill(item, 'full', item.full));
      }
    } else if (item.full !== null && item.full !== undefined) {
      pricePills.push(createPricePill(item, 'single', item.full));
    }

    return makeEl('article', { className: `item-card${soldOut ? ' is-sold-out' : ''}` }, [
      soldOut ? makeEl('span', { className: 'sold-out-overlay' }, t('soldOut')) : null,
      thumb,
      makeEl('div', { className: 'item-body' }, [
        makeEl('div', { className: 'item-top' }, [
          makeEl('div', { className: 'item-title-row' }, [
            makeEl('span', { className: `veg-mark ${item.type || 'veg'}`, title: item.type || 'veg' }),
            makeEl('h3', { className: 'item-name' }, item.name),
          ]),
          badges.length ? makeEl('div', { className: 'item-badges' }, badges) : null,
          item.description ? makeEl('p', { className: 'item-desc' }, item.description) : null,
        ]),
        makeEl('div', { className: 'price-row' }, pricePills),
      ]),
    ]);
  }

  function setupScrollSpy() {
    if (categoryObserver) categoryObserver.disconnect();
    const sections = document.querySelectorAll('.menu-category');
    if (!sections.length || !('IntersectionObserver' in window)) return;

    categoryObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const catId = entry.target.getAttribute('data-cat-id');
            document.querySelectorAll('.cat-chip').forEach((chip) => {
              const active = chip.getAttribute('data-cat-id') === catId;
              chip.classList.toggle('active', active);
              if (active) {
                chip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }
            });
            break;
          }
        }
      },
      { rootMargin: '-80px 0px -65% 0px', threshold: 0.05 }
    );
    sections.forEach((sec) => categoryObserver.observe(sec));
  }

  function renderMenuBody() {
    if (!menuData) return;
    const categories = [...(menuData.categories || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
    const qNorm = normalizeSearch(searchQuery);
    const todayWeekday = getWeekdayIST();

    // Popular strip (only when not searching)
    popularStrip.innerHTML = '';
    const popularItems = [];
    if (!qNorm) {
      for (const cat of categories) {
        for (const item of cat.items || []) {
          if (item.popular && item.available !== false && matchesDiet(item)) {
            popularItems.push({ item, catId: cat.id });
          }
        }
      }
    }
    if (popularItems.length) {
      popularSection.classList.remove('hidden');
      for (const { item } of popularItems) {
        const pills = [];
        if (item.half !== null && item.half !== undefined) {
          pills.push(createPricePill(item, 'half', item.half));
        }
        if (item.full !== null && item.full !== undefined) {
          pills.push(createPricePill(item, item.half !== null && item.half !== undefined ? 'full' : 'single', item.full));
        }
        const pCard = makeEl('div', { className: 'popular-card' }, [
          makeEl('div', { className: 'item-title-row' }, [
            makeEl('span', { className: `veg-mark ${item.type || 'veg'}` }),
            makeEl('strong', { className: 'item-name' }, item.name),
          ]),
          makeEl('div', { className: 'price-row' }, pills),
        ]);
        popularStrip.appendChild(pCard);
      }
    } else {
      popularSection.classList.add('hidden');
    }

    // Categories + Chips
    catChipsEl.innerHTML = '';
    menuCategoriesEl.innerHTML = '';
    let totalVisible = 0;

    for (const cat of categories) {
      const visibleItems = (cat.items || []).filter((it) => matchesDiet(it) && matchesQuery(it, qNorm));
      if (!visibleItems.length) continue;

      totalVisible += visibleItems.length;
      const catTitle = lang === 'hi' && cat.name_hi ? cat.name_hi : cat.name;

      const chip = makeEl(
        'button',
        {
          type: 'button',
          className: 'cat-chip',
          'data-cat-id': cat.id,
          onClick: () => {
            const target = document.getElementById(`cat-${cat.id}`);
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
        },
        `${CATEGORY_ICONS[cat.id] || ''} ${catTitle}`.trim()
      );
      catChipsEl.appendChild(chip);

      const grid = makeEl(
        'div',
        { className: 'items-grid' },
        visibleItems.map((it) => createItemCard(it, cat.id, todayWeekday))
      );

      const section = makeEl(
        'section',
        {
          id: `cat-${cat.id}`,
          className: 'menu-category',
          'data-cat-id': cat.id,
          'aria-labelledby': `heading-${cat.id}`,
        },
        [
          makeEl('div', { className: 'section-head' }, [
            makeEl('h2', { id: `heading-${cat.id}`, className: 'section-title' }, catTitle),
            makeEl('span', { className: 'section-count' }, String(visibleItems.length)),
          ]),
          grid,
        ]
      );
      menuCategoriesEl.appendChild(section);
    }

    if (catChipsEl.firstElementChild) {
      catChipsEl.firstElementChild.classList.add('active');
    }

    emptyStateEl.classList.toggle('hidden', totalVisible > 0);
    setupScrollSpy();
  }

  function renderAll() {
    applyTranslations();
    renderHeaderAndFooter();
    renderMenuBody();
    updateCartUI();
  }

  async function loadMenuData() {
    // 1. Instant render from localStorage cache
    let cached = null;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        cached = JSON.parse(raw);
        if (cached && cached.categories) {
          menuData = cached;
          renderAll();
        }
      }
    } catch (_) {}

    // 2. Background refresh: 1 single Firestore REST read
    try {
      const res = await fetch(FIRESTORE_URL, { cache: 'no-store' });
      if (res.ok) {
        const docJson = await res.json();
        const parsed = parseFirestoreDoc(docJson);
        if (parsed && Array.isArray(parsed.categories) && parsed.categories.length > 0) {
          if (!cached || parsed.updatedAt !== cached.updatedAt) {
            menuData = parsed;
            try {
              localStorage.setItem(CACHE_KEY, JSON.stringify(parsed));
            } catch (_) {}
            renderAll();
          }
          return;
        }
      }
    } catch (_) {}

    // 3. Fallback to bundled menu.json if no cache and Firestore unavailable/empty
    if (!menuData) {
      try {
        const fallbackRes = await fetch('./menu.json');
        if (fallbackRes.ok) {
          menuData = await fallbackRes.json();
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(menuData));
          } catch (_) {}
          renderAll();
        }
      } catch (_) {}
    }
  }

  // Event Listeners
  langToggleBtn.addEventListener('click', () => {
    lang = lang === 'en' ? 'hi' : 'en';
    localStorage.setItem(LANG_KEY, lang);
    renderAll();
  });

  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value;
    clearSearchBtn.classList.toggle('hidden', !searchQuery);
    renderMenuBody();
  });

  clearSearchBtn.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    renderMenuBody();
    searchInput.focus();
  });

  document.querySelectorAll('.diet-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diet-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      dietFilter = btn.getAttribute('data-diet') || 'all';
      renderMenuBody();
    });
  });

  resetFiltersBtn.addEventListener('click', () => {
    searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    dietFilter = 'all';
    document.querySelectorAll('.diet-chip').forEach((b) => b.classList.toggle('active', b.getAttribute('data-diet') === 'all'));
    renderMenuBody();
  });

  viewOrderBtn.addEventListener('click', () => {
    renderOrderModalItems();
    orderModal.classList.remove('hidden');
  });

  closeOrderModalBtn.addEventListener('click', () => orderModal.classList.add('hidden'));
  orderModal.addEventListener('click', (e) => {
    if (e.target === orderModal) orderModal.classList.add('hidden');
  });

  clearOrderBtn.addEventListener('click', () => {
    cart.clear();
    updateCartUI();
    renderMenuBody();
  });

  showWaiterBtn.addEventListener('click', () => {
    waiterList.innerHTML = '';
    waiterTableBadge.textContent = tableNumber ? `${t('table')} ${tableNumber}` : 'Dine-In';
    for (const entry of cart.values()) {
      const sizeLabel = entry.size === 'single' ? '' : ` (${entry.size === 'half' ? 'Half' : 'Full'})`;
      waiterList.appendChild(
        makeEl('li', {}, [
          makeEl('span', {}, `${entry.qty} × ${entry.name}${sizeLabel}`),
          makeEl('span', {}, `₹${entry.qty * entry.price}`),
        ])
      );
    }
    const { total } = getCartTotals();
    waiterTotal.textContent = `${t('estimatedTotal')}: ₹${total}`;
    orderModal.classList.add('hidden');
    waiterScreen.classList.remove('hidden');
  });

  closeWaiterBtn.addEventListener('click', () => waiterScreen.classList.add('hidden'));

  // Register scoped service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    });
  }

  loadMenuData();
})();
