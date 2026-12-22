/**
 * Screen 16: Settings — Maintenance & PWA (FR-34, TRD §3, PRD §8).
 * Load starting items (idempotent), Rebuild Totals, Install App, Check for Updates.
 */
import { el, clearEl } from '../utils/dom.js';
import { loadStartingItems } from '../seed-data.js';
import { importNovDecNotebookData } from '../import-nov-dec.js';
import { rebuildAllTotals } from '../services/monthClose.js';
import { showToast, handleError } from '../components/toast.js';
import { createSettingsTabs } from './settingsBackup.js';
import { state } from '../state.js';

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
});

export async function renderSettingsMaintenance(root) {
  clearEl(root);

  const seedBtn = el('button', { type: 'button', className: 'btn btn-primary' }, 'Load Starting Items (PRD §8)');
  const importBtn = el('button', { type: 'button', className: 'btn btn-primary' }, 'Import 1 Nov – 5 Dec Notebook');
  const rebuildBtn = el('button', { type: 'button', className: 'btn btn-secondary' }, 'Rebuild Totals');
  const installBtn = el('button', { type: 'button', className: 'btn btn-primary' }, 'Install App');
  const updateBtn = el('button', { type: 'button', className: 'btn btn-secondary' }, 'Check for Updates');

  seedBtn.onclick = async () => {
    seedBtn.disabled = true;
    seedBtn.textContent = 'Loading…';
    try {
      const res = await loadStartingItems();
      showToast(
        `Added ${res.itemsAdded} items, ${res.categoriesAdded} categories, ${res.fixedTypesAdded} fixed cost types.`,
        'success',
        4500
      );
    } catch (err) {
      handleError(err, 'Could not load starting items');
    } finally {
      seedBtn.disabled = false;
      seedBtn.textContent = 'Load Starting Items (PRD §8)';
    }
  };

  importBtn.onclick = async () => {
    importBtn.disabled = true;
    importBtn.textContent = 'Importing 35 days…';
    try {
      const res = await importNovDecNotebookData();
      showToast(`Imported ${res.daysImported} days (${res.expensesImported} expenses + sales).`, 'success', 5000);
    } catch (err) {
      handleError(err, 'Import failed');
    } finally {
      importBtn.disabled = false;
      importBtn.textContent = 'Import 1 Nov – 5 Dec Notebook';
    }
  };

  rebuildBtn.onclick = async () => {
    rebuildBtn.disabled = true;
    rebuildBtn.textContent = 'Rebuilding…';
    try {
      const res = await rebuildAllTotals();
      showToast(`Rebuilt ${res.rebuilt} day summary(s). Skipped ${res.skippedLocked} locked day(s).`, 'success', 4500);
    } catch (err) {
      handleError(err, 'Rebuild failed');
    } finally {
      rebuildBtn.disabled = false;
      rebuildBtn.textContent = 'Rebuild Totals';
    }
  };

  installBtn.onclick = async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
    } else {
      showToast('Use your browser menu → "Add to Home Screen" / "Install App".', 'info', 4500);
    }
  };

  updateBtn.onclick = async () => {
    if (!('serviceWorker' in navigator)) {
      showToast('Service worker not supported in this browser.', 'info');
      return;
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update();
        showToast(reg.waiting ? 'New version ready — tap Refresh in the update bar!' : 'App is up to date (v1.4).', 'success');
      } else {
        showToast('App is up to date (v1.4).', 'info');
      }
    } catch (err) {
      handleError(err, 'Update check failed');
    }
  };

  root.appendChild(el('div', { className: 'page-header' }, [el('h1', { className: 'page-title' }, 'Settings')]));
  root.appendChild(createSettingsTabs('maintenance'));
  root.appendChild(
    el('div', { className: 'grid-2' }, [
      el('div', { className: 'card', style: 'display:flex;flex-direction:column;gap:12px;' }, [
        el('h2', { className: 'card-title' }, 'App Health & Data'),
        el('div', { className: 'text-good', style: 'font-weight:600;' }, `● All Systems OK (${state.online ? 'Online' : 'Offline'})`),
        seedBtn,
        importBtn,
        rebuildBtn,
      ]),
      el('div', { className: 'card', style: 'display:flex;flex-direction:column;gap:12px;' }, [
        el('h2', { className: 'card-title' }, 'PWA Actions'),
        el('div', { className: 'text-muted', style: 'font-size:0.88rem;' }, 'App Version: v1.4 (Spark Plan)'),
        installBtn,
        updateBtn,
      ]),
    ])
  );
}
