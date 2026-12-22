/**
 * Screen 12: Fixed Costs (FR-22, FR-23).
 * Rent, Electricity, Water, Internet, Licence, Repairs, Other + recurring suggestions.
 */
import { el, clearEl } from '../utils/dom.js';
import { currentMonthIST, todayIST, formatDateDisplay } from '../utils/dates.js';
import { formatRupees, parseRupeesToPaise, paiseToInputValue } from '../utils/money.js';
import {
  listFixedCostTypes,
  saveFixedCostType,
  listFixedCosts,
  saveFixedCost,
  softDeleteFixedCost,
} from '../db/fixedCosts.js';
import { createMonthPicker } from '../components/monthPicker.js';
import { createDataTable } from '../components/dataTable.js';
import { createStatusChip } from '../components/chip.js';
import { showToast, handleError } from '../components/toast.js';
import { state } from '../state.js';

export async function renderFixedCostsPage(root) {
  clearEl(root);
  let monthKey = state.selectedMonth || currentMonthIST();
  let types = [];
  let costs = [];

  const tableHost = el('div', { className: 'card' });
  const suggestHost = el('div', { style: 'margin-bottom:14px;' });
  const totalEl = el('strong', { className: 'num text-gold', style: 'font-size:1.15rem;' }, '₹0');

  function openCostModal(existing = null, prefillType = null) {
    const typeSel = el(
      'select',
      { className: 'select' },
      types.map((t) =>
        el('option', { value: t.id, selected: t.id === (existing?.typeId || prefillType?.id) }, t.name)
      )
    );
    const defaultAmt = existing?.amount ?? prefillType?.defaultAmount ?? 0;
    const amtInput = el('input', {
      type: 'text',
      inputmode: 'decimal',
      className: 'input input-num',
      value: defaultAmt ? paiseToInputValue(defaultAmt) : '',
      required: true,
    });
    const statusSel = el('select', { className: 'select' }, [
      el('option', { value: 'PAID', selected: (existing?.status || 'PAID') === 'PAID' }, 'Paid'),
      el('option', { value: 'UNPAID', selected: existing?.status === 'UNPAID' }, 'Unpaid'),
    ]);
    const dateInput = el('input', { type: 'date', className: 'input', value: existing?.paidOn || todayIST() });
    const noteInput = el('input', { type: 'text', className: 'input', value: existing?.note || '' });

    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const amt = parseRupeesToPaise(amtInput.value);
          if (Number.isNaN(amt) || amt < 0) {
            showToast('Enter a valid amount', 'error');
            return;
          }
          saveBtn.disabled = true;
          try {
            await saveFixedCost(
              {
                monthKey,
                typeId: typeSel.value,
                amount: amt,
                status: statusSel.value,
                paidOn: dateInput.value,
                note: noteInput.value,
              },
              existing
            );
            showToast('Fixed cost saved', 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err, 'Could not save fixed cost');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Fixed Cost' : 'Add Fixed Cost'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Category / Type'), typeSel]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Amount (₹)'), amtInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Status'), statusSel]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Paid Date'), dateInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Note'), noteInput]),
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

  function openAddTypeModal() {
    const nameInput = el('input', { type: 'text', className: 'input', placeholder: 'e.g. Pest Control', required: true });
    const defInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: 'Default ₹ (optional)' });
    const recCheck = el('input', { type: 'checkbox', checked: true });
    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save Type');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const defAmt = defInput.value.trim() ? parseRupeesToPaise(defInput.value) : 0;
          saveBtn.disabled = true;
          try {
            await saveFixedCostType({ name: nameInput.value, defaultAmount: Number.isNaN(defAmt) ? 0 : defAmt, isRecurring: recCheck.checked });
            showToast('Fixed cost type added', 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err);
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, 'Add Fixed Cost Type'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Name *'), nameInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Default Amount (₹)'), defInput]),
        el('label', { style: 'display:inline-flex;align-items:center;gap:8px;' }, [recCheck, el('span', {}, 'Suggest every month (recurring)')]),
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
      [types, costs] = await Promise.all([
        listFixedCostTypes(),
        listFixedCosts({ monthKey }),
      ]);
      const typeNames = Object.fromEntries(types.map((t) => [t.id, t.name]));

      // Recurring suggestions not yet entered this month
      const enteredTypeIds = new Set(costs.map((c) => c.typeId));
      const missingRecurring = types.filter((t) => t.isRecurring && !enteredTypeIds.has(t.id));
      clearEl(suggestHost);
      if (missingRecurring.length > 0) {
        suggestHost.appendChild(
          el('div', { className: 'banner' }, [
            el('span', {}, 'Recurring bills to confirm this month:'),
            el(
              'div',
              { className: 'quick-chips' },
              missingRecurring.map((t) =>
                el('button', { type: 'button', className: 'quick-chip', onClick: () => openCostModal(null, t) }, `+ ${t.name}`)
              )
            ),
          ])
        );
      }

      const paidTotal = costs.filter((c) => c.status === 'PAID').reduce((a, c) => a + (Number(c.amount) || 0), 0);
      totalEl.textContent = formatRupees(paidTotal);

      clearEl(tableHost);
      tableHost.appendChild(
        createDataTable(
          [
            { key: 'typeId', label: 'Category', render: (r) => typeNames[r.typeId] || r.typeId },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => formatRupees(r.amount) },
            { key: 'status', label: 'Status', render: (r) => createStatusChip(r.status === 'PAID' ? 'PAID' : 'PENDING') },
            { key: 'paidOn', label: 'Paid Date', render: (r) => (r.paidOn ? formatDateDisplay(r.paidOn) : '—') },
            {
              key: 'actions',
              label: 'Action',
              align: 'right',
              render: (r) =>
                el('div', { style: 'display:inline-flex;gap:6px;' }, [
                  el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openCostModal(r) }, 'Edit'),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-sm btn-danger',
                      onClick: async () => {
                        if (!confirm('Move this fixed cost to Trash?')) return;
                        try {
                          await softDeleteFixedCost(r);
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
          costs,
          { emptyTitle: 'No fixed costs recorded this month' }
        )
      );
      tableHost.appendChild(
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line-soft);' }, [
          el('span', { className: 'text-muted' }, 'Total Paid This Month: '),
          totalEl,
        ])
      );
    } catch (err) {
      handleError(err, 'Could not load fixed costs');
    }
  }

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Fixed Costs'),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;' }, [
        createMonthPicker({
          value: monthKey,
          onChange: (m) => {
            monthKey = m;
            load();
          },
        }),
        el('button', { type: 'button', className: 'btn btn-secondary btn-sm', onClick: openAddTypeModal }, '+ Add Type'),
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: () => openCostModal() }, '+ Add Cost'),
      ]),
    ])
  );
  root.appendChild(suggestHost);
  root.appendChild(tableHost);

  await load();
}
