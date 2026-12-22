import { initAppChrome, showToast } from '../ui.js';
import { getLang, setLang, loadTranslations, applyTranslations, t } from '../i18n.js';

const LANG_CHOSEN_KEY = 'ns_lang_chosen_v1';

async function initLanguagePage() {
  await initAppChrome({
    activePage: 'language',
    titleOverride: 'New Sitara',
    subtitleOverride: 'Restaurant & Caterers',
  });

  const params = new URLSearchParams(window.location.search);
  const isFirstVisit = params.get('first') === '1';

  let selectedLang = getLang();
  const cards = document.querySelectorAll('.lang-card');
  const confirmBtn = document.getElementById('langConfirmBtn');
  const skipLink = document.getElementById('langSkipLink');

  if (isFirstVisit && skipLink) {
    skipLink.classList.remove('hidden');
  }

  const updateSelection = async (nextLang) => {
    selectedLang = nextLang;
    cards.forEach((card) => {
      const isSelected = card.getAttribute('data-lang') === selectedLang;
      card.classList.toggle('selected', isSelected);
      card.setAttribute('aria-checked', String(isSelected));
    });
    setLang(selectedLang);
    await loadTranslations(selectedLang);
    applyTranslations(document);
  };

  cards.forEach((card) => {
    card.addEventListener('click', () => {
      const lang = card.getAttribute('data-lang') || 'en';
      updateSelection(lang);
    });
  });

  const markChosenAndGo = () => {
    try {
      localStorage.setItem(LANG_CHOSEN_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    window.location.href = './index.html';
  };

  confirmBtn?.addEventListener('click', async () => {
    await updateSelection(selectedLang);
    showToast(selectedLang === 'hi' ? 'भाषा सहेजी गई: हिंदी' : 'Language saved: English');
    setTimeout(markChosenAndGo, 250);
  });

  skipLink?.addEventListener('click', (e) => {
    e.preventDefault();
    markChosenAndGo();
  });

  // Sync initial UI state
  await updateSelection(selectedLang);
}

initLanguagePage();
