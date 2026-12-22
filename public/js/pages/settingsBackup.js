/**
 * Screen 14: Settings — Backup & Export (FR-27, FR-32).
 */
import { el, clearEl } from '../utils/dom.js';
import { currentMonthIST, formatDateTimeDisplay } from '../utils/dates.js';
import { downloadExcelBackup, downloadJsonBackup } from '../services/backup.js';
import { loadMonthReportData } from '../services/monthClose.js';
import { exportMonthPdf } from '../services/exportPdf.js';
import { createMonthPicker } from '../components/monthPicker.js';
import { showToast, handleError } from '../components/toast.js';
import { state } from '../state.js';

export function createSettingsTabs(activeTab) {
  return el('div', { className: 'tabs' }, [
    el('a', { href: '#/settings/backup', className: `tab-btn${activeTab === 'backup' ? ' active' : ''}` }, 'Backup & Export'),
    el('a', { href: '#/settings/security', className: `tab-btn${activeTab === 'security' ? ' active' : ''}` }, 'Security & Data Safety'),
    el('a', { href: '#/settings/maintenance', className: `tab-btn${activeTab === 'maintenance' ? ' active' : ''}` }, 'Maintenance & PWA'),
  ]);
}

export async function renderSettingsBackup(root) {
  clearEl(root);
  let selectedMonth = state.selectedMonth || currentMonthIST();

  const lastBackupEl = el('div', { className: 'text-good', style: 'font-weight:600;margin:8px 0 14px;' }, formatDateTimeDisplay(state.settings?.lastBackupAt));

  const excelBtn = el('button', { type: 'button', className: 'btn btn-primary' }, 'Download Excel Backup');
  const jsonBtn = el('button', { type: 'button', className: 'btn btn-secondary' }, 'Download JSON Backup');
  const shareBtn = el('button', { type: 'button', className: 'btn btn-secondary' }, 'Share Backup (Drive / WhatsApp)');
  const pdfBtn = el('button', { type: 'button', className: 'btn btn-secondary' }, 'Export Monthly PDF');

  excelBtn.onclick = async () => {
    excelBtn.disabled = true;
    try {
      await downloadExcelBackup({ share: false });
      lastBackupEl.textContent = formatDateTimeDisplay(state.settings?.lastBackupAt);
      showToast('Excel backup downloaded', 'success');
    } catch (err) {
      handleError(err, 'Backup failed');
    } finally {
      excelBtn.disabled = false;
    }
  };

  jsonBtn.onclick = async () => {
    jsonBtn.disabled = true;
    try {
      await downloadJsonBackup({ share: false });
      lastBackupEl.textContent = formatDateTimeDisplay(state.settings?.lastBackupAt);
      showToast('JSON backup downloaded', 'success');
    } catch (err) {
      handleError(err, 'Backup failed');
    } finally {
      jsonBtn.disabled = false;
    }
  };

  shareBtn.onclick = async () => {
    shareBtn.disabled = true;
    try {
      const res = await downloadJsonBackup({ share: true });
      lastBackupEl.textContent = formatDateTimeDisplay(state.settings?.lastBackupAt);
      if (res === 'shared') showToast('Backup shared', 'success');
      else if (res === 'downloaded') showToast('Backup downloaded', 'success');
    } catch (err) {
      handleError(err, 'Share failed');
    } finally {
      shareBtn.disabled = false;
    }
  };

  pdfBtn.onclick = async () => {
    pdfBtn.disabled = true;
    try {
      const bundle = await loadMonthReportData(selectedMonth);
      await exportMonthPdf({ monthKey: selectedMonth, ...bundle }, { share: false });
      showToast('Monthly PDF exported', 'success');
    } catch (err) {
      handleError(err, 'PDF export failed');
    } finally {
      pdfBtn.disabled = false;
    }
  };

  root.appendChild(el('div', { className: 'page-header' }, [el('h1', { className: 'page-title' }, 'Settings')]));
  root.appendChild(createSettingsTabs('backup'));
  root.appendChild(
    el('div', { className: 'grid-2' }, [
      el('div', { className: 'card', style: 'display:flex;flex-direction:column;gap:10px;' }, [
        el('h2', { className: 'card-title' }, 'Full Database Backup'),
        el('div', { className: 'text-muted', style: 'font-size:0.86rem;' }, 'Last Backup:'),
        lastBackupEl,
        excelBtn,
        jsonBtn,
        shareBtn,
        el('div', { style: 'display:flex;gap:8px;align-items:center;margin-top:8px;' }, [
          createMonthPicker({
            value: selectedMonth,
            onChange: (m) => { selectedMonth = m; },
          }),
          pdfBtn,
        ]),
      ]),
      el('div', { className: 'card', style: 'display:flex;flex-direction:column;gap:12px;' }, [
        el('h2', { className: 'card-title' }, 'Backup Reminders'),
        el('p', { className: 'text-muted', style: 'margin:0;font-size:0.88rem;' },
          'Because the free Spark plan has no automatic Firebase backups, the app reminds you to download a backup on these days if your last backup is older than 7 days:'),
        el('label', { style: 'display:flex;align-items:center;gap:8px;' }, [
          el('input', { type: 'checkbox', checked: true, disabled: true }),
          el('span', {}, '1st of every Month'),
        ]),
        el('label', { style: 'display:flex;align-items:center;gap:8px;' }, [
          el('input', { type: 'checkbox', checked: true, disabled: true }),
          el('span', {}, 'Every Sunday'),
        ]),
        el('div', { className: 'text-muted', style: 'font-size:0.82rem;margin-top:6px;' },
          'Optional: enable .github/workflows/weekly-backup.yml in GitHub for automatic weekly JSON snapshots.'),
      ]),
    ])
  );
}
