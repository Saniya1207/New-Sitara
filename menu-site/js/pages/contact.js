import { CONFIG } from '../config.js';
import { initAppChrome, createMosqueSkyline, showToast, escapeHtml } from '../ui.js';
import { loadMenuData } from '../data.js';
import { t } from '../i18n.js';

function renderContactInfo(menuData) {
  const restaurant = menuData?.restaurant || {};
  const phoneDisplay = restaurant.phone_display || CONFIG.PHONE_DISPLAY || '88305 35029';
  const phoneDigits = String(restaurant.whatsapp || CONFIG.WHATSAPP || '918830535029').replace(/\D/g, '');
  const address = CONFIG.ADDRESS || restaurant.address || t('contact.addressPlaceholder', `${CONFIG.CITY}, Mumbai`);
  const timings = CONFIG.TIMINGS || restaurant.timings || t('contact.timingsPlaceholder', 'Open Daily • Timings coming soon');

  const phoneLink = document.getElementById('contactPhoneLink');
  if (phoneLink) {
    phoneLink.href = `tel:+${phoneDigits}`;
    phoneLink.textContent = `+91 ${phoneDisplay}`;
  }

  const addrEl = document.getElementById('contactAddressText');
  if (addrEl) addrEl.textContent = address;

  const mapsBtn = document.getElementById('contactMapsBtn');
  if (mapsBtn) {
    const query = `${CONFIG.RESTAURANT_NAME}, ${address}`;
    mapsBtn.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }

  const timingsEl = document.getElementById('contactTimingsText');
  if (timingsEl) timingsEl.textContent = timings;

  const waBtn = document.getElementById('contactWaBtn');
  if (waBtn) {
    waBtn.href = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hi ${CONFIG.RESTAURANT_NAME}!`)}`;
  }

  const igBtn = document.getElementById('contactIgBtn');
  const fbBtn = document.getElementById('contactFbBtn');
  if (igBtn) {
    if (CONFIG.INSTAGRAM_URL) {
      igBtn.href = CONFIG.INSTAGRAM_URL;
    } else {
      igBtn.addEventListener('click', (e) => {
        e.preventDefault();
        showToast('Instagram link coming soon');
      });
    }
  }
  if (fbBtn) {
    if (CONFIG.FACEBOOK_URL) {
      fbBtn.href = CONFIG.FACEBOOK_URL;
    } else {
      fbBtn.addEventListener('click', (e) => {
        e.preventDefault();
        showToast('Facebook link coming soon');
      });
    }
  }
}

async function initContactPage() {
  await initAppChrome({
    activePage: 'contact',
    titleOverride: t('contact.title', 'Contact Us'),
    subtitleOverride: 'Restaurant & Caterers',
  });

  const skylineWrap = document.getElementById('contactSkylineWrap');
  if (skylineWrap) skylineWrap.innerHTML = createMosqueSkyline();

  renderContactInfo(null);
  try {
    const data = await loadMenuData((fresh) => renderContactInfo(fresh));
    renderContactInfo(data);
  } catch {
    // Already rendered from CONFIG defaults
  }
}

initContactPage();
