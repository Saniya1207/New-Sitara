import { CONFIG } from '../config.js';
import { initAppChrome, createCornerOrnaments } from '../ui.js';
import { loadMenuData } from '../data.js';
import { getLang, t } from '../i18n.js';

function initHeroFallback() {
  const img = document.getElementById('aboutHeroImg');
  const fallback = document.getElementById('aboutHeroFallback');
  if (!img || !fallback) return;

  const showFallback = () => {
    img.classList.add('hidden');
    fallback.classList.remove('hidden');
  };

  if (img.complete && img.naturalWidth === 0) {
    showFallback();
  } else {
    img.addEventListener('error', showFallback);
  }
}

function applyAboutCopy(menuData) {
  const leadEl = document.getElementById('aboutLead');
  if (!leadEl) return;

  const lang = getLang();
  const restaurant = menuData?.restaurant || {};
  const customAbout = lang === 'hi'
    ? (restaurant.about_hi || '')
    : (restaurant.about || CONFIG.ABOUT_TEXT || '');

  if (customAbout) {
    leadEl.textContent = customAbout;
  } else {
    leadEl.textContent = t(
      'about.lead',
      'A place where taste meets warmth. Serving delicious food with love and care.'
    );
  }
}

async function initAboutPage() {
  await initAppChrome({
    activePage: 'about',
    titleOverride: t('about.title', 'About Us'),
    subtitleOverride: 'Restaurant & Caterers',
  });

  const sheet = document.getElementById('aboutSheet');
  if (sheet) {
    sheet.insertAdjacentHTML('afterbegin', createCornerOrnaments());
  }

  initHeroFallback();

  try {
    const data = await loadMenuData((fresh) => applyAboutCopy(fresh));
    applyAboutCopy(data);
  } catch {
    applyAboutCopy(null);
  }
}

initAboutPage();
