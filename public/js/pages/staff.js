/**
 * Screen 11: Staff & Salary (FR-19 to FR-21).
 * Gold initials circles (no photo storage). Salary Due = salary - advances - paid - deductions.
 */
import { el, clearEl } from '../utils/dom.js';
import { currentMonthIST, todayIST, formatDateDisplay } from '../utils/dates.js';
import { formatRupees, parseRupeesToPaise, paiseToInputValue } from '../utils/money.js';
import { listStaff, saveStaffMember, softDeleteStaffMember } from '../db/staff.js';
import { listSalaryEntries, saveSalaryEntry, softDeleteSalaryEntry } from '../db/salary.js';
import { computeStaffSalarySummary } from '../services/reports.js';
import { createMonthPicker } from '../components/monthPicker.js';
import { createDataTable } from '../components/dataTable.js';
import { createStatusChip } from '../components/chip.js';
import { showToast, handleError } from '../components/toast.js';
import { state } from '../state.js';

function initials(name) {
  return String(name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || '?';
}

export async function renderStaffPage(root) {
  clearEl(root);
  let monthKey = state.selectedMonth || currentMonthIST();
  let staffList = [];
  let entries = [];

  const staffHost = el('div', { className: 'card' });
  const entriesHost = el('div', { className: 'card', style: 'margin-top:16px;' });
  const staffSelect = el('select', { className: 'select', 'aria-label': 'Select staff' });
  const typeSelect = el('select', { className: 'select', 'aria-label': 'Entry type' }, [
    el('option', { value: 'SALARY' }, 'Salary'),
    el('option', { value: 'ADVANCE' }, 'Advance'),
    el('option', { value: 'BONUS' }, 'Bonus'),
    el('option', { value: 'DEDUCTION' }, 'Deduction'),
  ]);
  const amtInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '₹ 0' });
  const dateInput = el('input', { type: 'date', className: 'input', value: todayIST() });
  const noteInput = el('input', { type: 'text', className: 'input', placeholder: 'Note (optional)' });
  const recordBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Record');

  function openStaffModal(existing = null) {
    const nameInput = el('input', { type: 'text', className: 'input', value: existing?.name || '', required: true });
    const roleInput = el('input', { type: 'text', className: 'input', value: existing?.role || '', placeholder: 'Chef, Helper, Manager' });
    const phoneInput = el('input', { type: 'tel', className: 'input', value: existing?.phone || '' });
    const salInput = el('input', {
      type: 'text',
      inputmode: 'decimal',
      className: 'input input-num',
      value: existing?.monthlySalary ? paiseToInputValue(existing.monthlySalary) : '',
      required: true,
    });
    const activeCheck = el('input', { type: 'checkbox', checked: existing ? existing.isActive !== false : true });

    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const salPaise = parseRupeesToPaise(salInput.value);
          if (!nameInput.value.trim() || Number.isNaN(salPaise) || salPaise < 0) {
            showToast('Enter valid name and monthly salary.', 'error');
            return;
          }
          saveBtn.disabled = true;
          try {
            await saveStaffMember(
              {
                name: nameInput.value,
                role: roleInput.value,
                phone: phoneInput.value,
                monthlySalary: salPaise,
                joinedOn: existing?.joinedOn || todayIST(),
                isActive: activeCheck.checked,
              },
              existing
            );
            showToast(existing ? 'Staff updated' : 'Staff added', 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err, 'Could not save staff');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Staff' : 'Add Staff'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Name *'), nameInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Role'), roleInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Phone'), phoneInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Monthly Salary (₹) *'), salInput]),
        el('label', { style: 'display:inline-flex;align-items:center;gap:8px;' }, [activeCheck, el('span', {}, 'Active')]),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          saveBtn,
        ]),
      ]
    );
    backdrop.appendChild(el('div', { className: 'modal-box', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
  }

  async function load() {
    try {
      [staffList, entries] = await Promise.all([
        listStaff({ includeInactive: true }),
        listSalaryEntries({ monthKey }),
      ]);

      const summaryRows = computeStaffSalarySummary({ staffList, salaryEntries: entries, monthKey });

      clearEl(staffSelect);
      staffSelect.appendChild(el('option', { value: '' }, 'Select Staff'));
      for (const s of staffList.filter((x) => x.isActive !== false)) {
        staffSelect.appendChild(el('option', { value: s.id }, s.name));
      }

      clearEl(staffHost);
      staffHost.appendChild(el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Staff & Monthly Due'));
      staffHost.appendChild(
        createDataTable(
          [
            {
              key: 'name',
              label: 'Name',
              render: (r) =>
                el('div', { style: 'display:flex;align-items:center;gap:10px;' }, [
                  el('div', { className: 'avatar-initials' }, initials(r.staff.name)),
                  el('div', {}, [
                    el('strong', {}, r.staff.name),
                    el('div', { className: 'text-muted', style: 'font-size:0.78rem;' }, r.staff.role || 'Staff'),
                  ]),
                ]),
            },
            { key: 'phone', label: 'Phone', render: (r) => r.staff.phone || '—' },
            { key: 'baseSalary', label: 'Monthly Salary', align: 'right', render: (r) => formatRupees(r.baseSalary) },
            { key: 'netPaid', label: 'Paid', align: 'right', render: (r) => formatRupees(r.netPaid) },
            {
              key: 'salaryDue',
              label: 'Due',
              align: 'right',
              render: (r) => el('strong', { className: r.salaryDue > 0 ? 'text-gold' : 'text-good' }, formatRupees(r.salaryDue)),
            },
            { key: 'status', label: 'Status', render: (r) => createStatusChip(r.staff.isActive !== false ? 'ACTIVE' : 'INACTIVE') },
            {
              key: 'actions',
              label: 'Action',
              align: 'right',
              render: (r) =>
                el('div', { style: 'display:inline-flex;gap:6px;' }, [
                  el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openStaffModal(r.staff) }, 'Edit'),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-sm btn-danger',
                      onClick: async () => {
                        if (!confirm(`Move "${r.staff.name}" to Trash?`)) return;
                        try {
                          await softDeleteStaffMember(r.staff);
                          showToast('Moved to Trash', 'success');
                          await load();
                        } catch (err) {
                          handleError(err);
                        }
                      },
                    },
                    '🗑'
                  ),
                ]),
            },
          ],
          summaryRows,
          { emptyTitle: 'No staff members yet', emptySubtitle: 'Tap "+ Add Staff" to add your team.' }
        )
      );

      const staffNames = Object.fromEntries(staffList.map((s) => [s.id, s.name]));
      clearEl(entriesHost);
      entriesHost.appendChild(el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Salary Payments This Month'));
      entriesHost.appendChild(
        createDataTable(
          [
            { key: 'paidOn', label: 'Date', render: (e) => formatDateDisplay(e.paidOn) },
            { key: 'staffId', label: 'Staff', render: (e) => staffNames[e.staffId] || '—' },
            { key: 'type', label: 'Type' },
            { key: 'amount', label: 'Amount', align: 'right', render: (e) => formatRupees(e.amount) },
            { key: 'note', label: 'Note', render: (e) => e.note || '—' },
            {
              key: 'actions',
              label: 'Action',
              align: 'right',
              render: (e) =>
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-sm btn-danger',
                    onClick: async () => {
                      if (!confirm('Move this salary entry to Trash?')) return;
                      try {
                        await softDeleteSalaryEntry(e);
                        showToast('Moved to Trash', 'success');
                        await load();
                      } catch (err) {
                        handleError(err);
                      }
                    },
                  },
                  '🗑'
                ),
            },
          ],
          entries,
          { emptyTitle: 'No salary entries this month' }
        )
      );
    } catch (err) {
      handleError(err, 'Could not load staff');
    }
  }

  const recordForm = el(
    'form',
    {
      className: 'card',
      style: 'margin-top:16px;',
      onSubmit: async (e) => {
        e.preventDefault();
        const amt = parseRupeesToPaise(amtInput.value);
        if (!staffSelect.value || Number.isNaN(amt) || amt <= 0) {
          showToast('Select staff and enter a valid positive amount.', 'error');
          return;
        }
        recordBtn.disabled = true;
        try {
          await saveSalaryEntry({
            staffId: staffSelect.value,
            monthKey,
            type: typeSelect.value,
            amount: amt,
            paidOn: dateInput.value || todayIST(),
            note: noteInput.value,
          });
          amtInput.value = '';
          noteInput.value = '';
          showToast('Salary entry recorded', 'success');
          await load();
        } catch (err) {
          handleError(err, 'Could not record salary entry');
        } finally {
          recordBtn.disabled = false;
        }
      },
    },
    [
      el('h3', { className: 'card-title', style: 'margin-bottom:12px;' }, 'Salary Record'),
      el('div', { className: 'grid-4', style: 'align-items:end;' }, [
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Staff'), staffSelect]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Type'), typeSelect]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Amount (₹)'), amtInput]),
        el('div', { style: 'display:flex;gap:8px;' }, [dateInput, recordBtn]),
      ]),
      el('div', { style: 'margin-top:10px;' }, noteInput),
    ]
  );

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Staff & Salary'),
      el('div', { style: 'display:flex;gap:8px;align-items:center;' }, [
        createMonthPicker({
          value: monthKey,
          onChange: (m) => {
            monthKey = m;
            load();
          },
        }),
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: () => openStaffModal() }, '+ Add Staff'),
      ]),
    ])
  );
  root.appendChild(staffHost);
  root.appendChild(recordForm);
  root.appendChild(entriesHost);

  await load();
}
