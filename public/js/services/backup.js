/**
 * Full backup (JSON + Excel) and Web Share API / download helper.
 */
import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { saveAppSettings } from '../db/months.js';
import { setState } from '../state.js';
import { todayIST } from '../utils/dates.js';

const COLLECTIONS = [
  'settings',
  'categories',
  'items',
  'parties',
  'expenses',
  'dailySales',
  'creditSales',
  'partyPayments',
  'staff',
  'salaryEntries',
  'fixedCostTypes',
  'fixedCosts',
  'dailySummaries',
  'monthClosures',
  'auditLog',
];

export async function exportAllCollections() {
  const data = {};
  const snaps = await Promise.all(COLLECTIONS.map((col) => getDocs(collection(db, col))));
  COLLECTIONS.forEach((col, idx) => {
    data[col] = snaps[idx].docs.map((d) => ({ id: d.id, ...d.data() }));
  });
  return data;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function shareOrDownloadFile(blob, filename, title = 'New Sitara Khata Backup') {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ title, files: [file] });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  triggerDownload(blob, filename);
  return 'downloaded';
}

export async function downloadJsonBackup({ share = false } = {}) {
  const dump = await exportAllCollections();
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'New Sitara Khata PWA',
    collections: dump,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const filename = `new-sitara-backup-${todayIST()}.json`;
  const res = share ? await shareOrDownloadFile(blob, filename) : (triggerDownload(blob, filename), 'downloaded');
  const updated = await saveAppSettings({ lastBackupAt: Date.now() });
  setState({ settings: updated });
  return res;
}

export async function downloadExcelBackup({ share = false } = {}) {
  if (!window.XLSX) throw new Error('Excel library not loaded');
  const dump = await exportAllCollections();
  const wb = window.XLSX.utils.book_new();

  for (const col of COLLECTIONS) {
    const rows = dump[col] || [];
    const sheetRows = rows.length > 0 ? rows.map((r) => ({ ...r })) : [{ info: 'No records' }];
    const ws = window.XLSX.utils.json_to_sheet(sheetRows);
    window.XLSX.utils.book_append_sheet(wb, ws, col.slice(0, 31));
  }

  const out = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = `new-sitara-backup-${todayIST()}.xlsx`;
  const res = share ? await shareOrDownloadFile(blob, filename) : (triggerDownload(blob, filename), 'downloaded');
  const updated = await saveAppSettings({ lastBackupAt: Date.now() });
  setState({ settings: updated });
  return res;
}
