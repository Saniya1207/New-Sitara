/**
 * Screen 15: Settings — Security & Data Safety (FR-30, FR-31, FR-33).
 * Change Password, Month Lock, Trash (90 days with restore), Audit Log.
 */
import {
  collection,
  doc,
  getDocs,
  updateDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { el, clearEl } from '../utils/dom.js';
import { currentMonthIST, formatMonthLabel, formatDateTimeDisplay } from '../utils/dates.js';
import { changeAdminPassword, friendlyAuthError } from '../auth.js';
import { getMonthClosure } from '../db/months.js';
import { listAuditLog, logAudit } from '../db/audit.js';
import { closeMonth, reopenMonth } from '../services/monthClose.js';
import { rebuildDaySummary } from '../services/summary.js';
import { createMonthPicker } from '../components/monthPicker.js';
import { createDataTable } from '../components/dataTable.js';
import { showToast, handleError } from '../components/toast.js';
import { createSettingsTabs } from './settingsBackup.js';
import { state } from '../state.js';

const TRASH_COLLECTIONS = [
  'expenses',
  'dailySales',
  'creditSales',
  'partyPayments',
  'items',
  'categories',
  'parties',
  'staff',
  'salaryEntries',
  'fixedCosts',
];

export async function renderSettingsSecurity(root) {
  clearEl(root);
  let lockMonthKey = state.selectedMonth || currentMonthIST();

  const curPwd = el('input', { type: 'password', className: 'input', placeholder: 'Current password', required: true });
  const newPwd = el('input', { type: 'password', className: 'input', placeholder: 'New password (min 6 chars)', required: true });
  const confPwd = el('input', { type: 'password', className: 'input', placeholder: 'Confirm new password', required: true });
  const pwdBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Update Password');

  const pwdForm = el(
    'form',
    {
      className: 'card',
      style: 'display:flex;flex-direction:column;gap:10px;',
      onSubmit: async (e) => {
        e.preventDefault();
        if (newPwd.value.length < 6) {
          showToast('New password must be at least 6 characters.', 'error');
          return;
        }
        if (newPwd.value !== confPwd.value) {
          showToast('Passwords do not match.', 'error');
          return;
        }
        pwdBtn.disabled = true;
        try {
          await changeAdminPassword(curPwd.value, newPwd.value);
          curPwd.value = '';
          newPwd.value = '';
          confPwd.value = '';
          showToast('Password updated successfully', 'success');
        } catch (err) {
          showToast(friendlyAuthError(err), 'error');
        } finally {
          pwdBtn.disabled = false;
        }
      },
    },
    [
      el('h2', { className: 'card-title' }, 'Change Password'),
      curPwd,
      newPwd,
      confPwd,
      pwdBtn,
    ]
  );

  const lockStatusEl = el('div', { className: 'text-muted', style: 'font-size:0.88rem;' }, 'Checking…');
  const lockActionBtn = el('button', { type: 'button', className: 'btn btn-primary' }, 'Lock Month');

  async function refreshLockStatus() {
    try {
      const c = await getMonthClosure(lockMonthKey);
      const locked = c?.locked === true;
      lockStatusEl.textContent = locked
        ? `🔒 ${formatMonthLabel(lockMonthKey)} is LOCKED (closed ${formatDateTimeDisplay(c.closedAt)})`
        : `🔓 ${formatMonthLabel(lockMonthKey)} is OPEN for editing`;
      lockActionBtn.textContent = locked ? 'Reopen Month (Password Required)' : 'Lock Month';
      lockActionBtn.className = locked ? 'btn btn-danger' : 'btn btn-primary';
      lockActionBtn.onclick = async () => {
        if (!locked) {
          if (!confirm(`Lock ${formatMonthLabel(lockMonthKey)}?`)) return;
          lockActionBtn.disabled = true;
          try {
            await closeMonth(lockMonthKey);
            showToast('Month locked', 'success');
            await refreshLockStatus();
          } catch (err) {
            handleError(err);
          } finally {
            lockActionBtn.disabled = false;
          }
        } else {
          const pwd = prompt('Enter your admin password to reopen this month:');
          if (!pwd) return;
          lockActionBtn.disabled = true;
          try {
            await reopenMonth(lockMonthKey, pwd);
            showToast('Month reopened', 'success');
            await refreshLockStatus();
          } catch (err) {
            handleError(err, 'Password incorrect or reopen failed');
          } finally {
            lockActionBtn.disabled = false;
          }
        }
      };
    } catch (err) {
      handleError(err);
    }
  }

  const lockCard = el('div', { className: 'card', style: 'display:flex;flex-direction:column;gap:12px;' }, [
    el('h2', { className: 'card-title' }, 'Month Lock'),
    createMonthPicker({
      value: lockMonthKey,
      onChange: (m) => {
        lockMonthKey = m;
        refreshLockStatus();
      },
    }),
    lockStatusEl,
    lockActionBtn,
  ]);

  const drawerHost = el('div', { style: 'margin-top:16px;' });

  async function openTrash() {
    clearEl(drawerHost);
    drawerHost.appendChild(el('div', { className: 'card' }, 'Loading Trash…'));
    try {
      const cutoff = Date.now() - 90 * 86400000;
      const snaps = await Promise.all(TRASH_COLLECTIONS.map((c) => getDocs(collection(db, c))));
      const deletedRows = [];
      TRASH_COLLECTIONS.forEach((col, i) => {
        for (const d of snaps[i].docs) {
          const data = d.data();
          if (data.deletedAt && data.deletedAt >= cutoff) {
            deletedRows.push({
              col,
              id: d.id,
              data,
              label: data.itemName || data.name || data.date || d.id,
              deletedAt: data.deletedAt,
            });
          }
        }
      });
      deletedRows.sort((a, b) => b.deletedAt - a.deletedAt);

      clearEl(drawerHost);
      drawerHost.appendChild(
        el('div', { className: 'card' }, [
          el('div', { className: 'card-header' }, [
            el('h2', { className: 'card-title' }, 'Trash (90 Days)'),
            el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => clearEl(drawerHost) }, 'Close'),
          ]),
          createDataTable(
            [
              { key: 'col', label: 'Collection' },
              { key: 'label', label: 'Record' },
              { key: 'deletedAt', label: 'Deleted', render: (r) => formatDateTimeDisplay(r.deletedAt) },
              {
                key: 'action',
                label: 'Restore',
                align: 'right',
                render: (r) =>
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-sm btn-primary',
                      onClick: async () => {
                        try {
                          await updateDoc(doc(db, r.col, r.id), { deletedAt: null, updatedAt: Date.now() });
                          await logAudit(r.col, r.id, 'RESTORE', { deletedAt: r.deletedAt }, { deletedAt: null });
                          if ((r.col === 'expenses' || r.col === 'partyPayments') && r.data.date) {
                            await rebuildDaySummary(r.data.date);
                          } else if (r.col === 'dailySales') {
                            await rebuildDaySummary(r.id);
                          }
                          showToast('Record restored', 'success');
                          await openTrash();
                        } catch (err) {
                          handleError(err, 'Could not restore (month may be locked)');
                        }
                      },
                    },
                    'Restore'
                  ),
              },
            ],
            deletedRows,
            { emptyTitle: 'Trash is empty' }
          ),
        ])
      );
    } catch (err) {
      handleError(err, 'Could not load Trash');
    }
  }

  async function openAuditLog() {
    clearEl(drawerHost);
    drawerHost.appendChild(el('div', { className: 'card' }, 'Loading Audit Log…'));
    try {
      const logs = await listAuditLog(150);
      clearEl(drawerHost);
      drawerHost.appendChild(
        el('div', { className: 'card' }, [
          el('div', { className: 'card-header' }, [
            el('h2', { className: 'card-title' }, 'Audit Log'),
            el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => clearEl(drawerHost) }, 'Close'),
          ]),
          createDataTable(
            [
              { key: 'at', label: 'When', render: (r) => formatDateTimeDisplay(r.at) },
              { key: 'entity', label: 'Collection' },
              { key: 'action', label: 'Action' },
              { key: 'entityId', label: 'Record ID' },
            ],
            logs,
            { emptyTitle: 'No audit entries yet' }
          ),
        ])
      );
    } catch (err) {
      handleError(err, 'Could not load Audit Log');
    }
  }

  root.appendChild(el('div', { className: 'page-header' }, [el('h1', { className: 'page-title' }, 'Settings')]));
  root.appendChild(createSettingsTabs('security'));
  root.appendChild(el('div', { className: 'grid-2' }, [pwdForm, lockCard]));
  root.appendChild(
    el('div', { className: 'grid-2', style: 'margin-top:16px;' }, [
      el('div', { className: 'card', style: 'display:flex;justify-content:space-between;align-items:center;' }, [
        el('div', {}, [
          el('h3', { className: 'card-title' }, 'Trash (90 Days)'),
          el('div', { className: 'text-muted', style: 'font-size:0.84rem;' }, 'Recover soft-deleted records'),
        ]),
        el('button', { type: 'button', className: 'btn btn-secondary', onClick: openTrash }, 'View Trash'),
      ]),
      el('div', { className: 'card', style: 'display:flex;justify-content:space-between;align-items:center;' }, [
        el('div', {}, [
          el('h3', { className: 'card-title' }, 'Audit Log'),
          el('div', { className: 'text-muted', style: 'font-size:0.84rem;' }, 'Every create, update, delete & lock'),
        ]),
        el('button', { type: 'button', className: 'btn btn-secondary', onClick: openAuditLog }, 'View Log'),
      ]),
    ])
  );
  root.appendChild(drawerHost);

  await refreshLockStatus();
}
