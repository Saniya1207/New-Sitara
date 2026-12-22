/**
 * Screen 5: Day Detail (FR-24, FR-10).
 * Month calendar + Day's Sales, Expenses, Net + list of entries with Edit & Soft Delete.
 */
import { el, clearEl } from '../utils/dom.js';
import { todayIST, toMonthKey, formatDateDisplay, addDays } from '../utils/dates.js';
import { formatRupees, parseRupeesToPaise, paiseToInputValue } from '../utils/money.js';
import { listMonthSummaries } from '../db/summaries.js';
import { listExpensesByDate, updateExpense, softDeleteExpense } from '../db/expenses.js';
import { getDailySale, softDeleteDailySale } from '../db/sales.js';
import { createMonthPicker } from '../components/monthPicker.js';
import { createMonthCalendar } from '../components/calendar.js';
import { createStatCard } from '../components/statCard.js';
import { createDataTable } from '../components/dataTable.js';
import { createStatusChip } from '../components/chip.js';
import { showToast, handleError } from '../components/toast.js';
import { state, setState } from '../state.js';

export async function renderDayDetail(root) {
  clearEl(root);
  let selectedDate = state.selectedDate || todayIST();
  let selectedMonth = toMonthKey(selectedDate);

  const titleEl = el('h1', { className: 'page-title' }, `Day Detail — ${formatDateDisplay(selectedDate)}`);
  const calendarHost = el('div', { className: 'card' });
  const statsHost = el('div', { className: 'grid-3' });
  const entriesHost = el('div', {});

  function openEditExpenseModal(exp) {
    const amtInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', value: paiseToInputValue(exp.amount) });
    const noteInput = el('input', { type: 'text', className: 'input', value: exp.note || '' });
    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const amt = parseRupeesToPaise(amtInput.value);
          if (Number.isNaN(amt) || amt <= 0) {
            showToast('Enter a valid positive amount.', 'error');
            return;
          }
          saveBtn.disabled = true;
          try {
            await updateExpense(exp, { amount: amt, note: noteInput.value });
            showToast('Expense updated', 'success');
            backdrop.remove();
            await refresh();
          } catch (err) {
            handleError(err, 'Could not update expense');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, `Edit: ${exp.itemName}`),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Amount (₹)'), amtInput]),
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

  async function refresh() {
    titleEl.textContent = `Day Detail — ${formatDateDisplay(selectedDate)}`;
    setState({ selectedDate, selectedMonth });
    try {
      const [monthSummaries, dayExpenses, daySale] = await Promise.all([
        listMonthSummaries(selectedMonth),
        listExpensesByDate(selectedDate),
        getDailySale(selectedDate),
      ]);

      const summaryByDate = {};
      for (const s of monthSummaries) summaryByDate[s.id] = s;

      clearEl(calendarHost);
      calendarHost.appendChild(
        el('div', { className: 'card-header' }, [
          createMonthPicker({
            value: selectedMonth,
            onChange: (m) => {
              selectedMonth = m;
              selectedDate = `${m}-01`;
              refresh();
            },
          }),
          el('div', { style: 'display:flex;gap:6px;' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-secondary',
              onClick: () => {
                selectedDate = addDays(selectedDate, -1);
                selectedMonth = toMonthKey(selectedDate);
                refresh();
              },
            }, '‹'),
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-secondary',
              onClick: () => {
                selectedDate = addDays(selectedDate, 1);
                selectedMonth = toMonthKey(selectedDate);
                refresh();
              },
            }, '›'),
          ]),
        ])
      );
      calendarHost.appendChild(
        createMonthCalendar({
          monthKey: selectedMonth,
          selectedDate,
          summaryByDate,
          onSelectDate: (d) => {
            selectedDate = d;
            refresh();
          },
        })
      );

      const salesTotal = daySale ? daySale.totalSale : 0;
      const expPaidTotal = dayExpenses.reduce((acc, e) => acc + (Number(e.paidAtEntry) || 0), 0);
      const net = salesTotal - expPaidTotal;

      clearEl(statsHost);
      statsHost.appendChild(createStatCard({ label: 'Sales', valueText: formatRupees(salesTotal), tone: 'good' }));
      statsHost.appendChild(createStatCard({ label: 'Expenses (Paid)', valueText: formatRupees(expPaidTotal), tone: 'gold' }));
      statsHost.appendChild(
        createStatCard({
          label: 'Net',
          valueText: formatRupees(net, { showSign: true }),
          tone: net >= 0 ? 'good' : 'bad',
        })
      );

      const rows = [];
      if (daySale) {
        rows.push({
          kind: 'SALE',
          label: `Counter Sales (Cash ${formatRupees(daySale.cash)}, UPI ${formatRupees(daySale.upi)}, Card ${formatRupees(daySale.card)})`,
          type: 'Sale',
          amount: daySale.totalSale,
          status: 'PAID',
          raw: daySale,
        });
      }
      for (const e of dayExpenses) {
        rows.push({
          kind: 'EXPENSE',
          label: e.itemName + (e.note ? ` — ${e.note}` : ''),
          type: 'Expense',
          amount: e.amount,
          status: e.paymentStatus || 'PAID',
          raw: e,
        });
      }

      clearEl(entriesHost);
      entriesHost.appendChild(
        createDataTable(
          [
            { key: 'label', label: 'Item / Party' },
            { key: 'type', label: 'Type' },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => formatRupees(r.amount) },
            { key: 'status', label: 'Status', render: (r) => createStatusChip(r.status) },
            {
              key: 'actions',
              label: 'Action',
              align: 'right',
              render: (r) =>
                el('div', { style: 'display:inline-flex;gap:6px;' }, [
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-sm btn-secondary',
                      onClick: () => {
                        if (r.kind === 'SALE') {
                          setState({ selectedDate });
                          window.location.hash = '#/add-sales';
                        } else {
                          openEditExpenseModal(r.raw);
                        }
                      },
                    },
                    'Edit'
                  ),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-sm btn-danger',
                      onClick: async () => {
                        if (!confirm(`Move this ${r.type.toLowerCase()} to Trash?`)) return;
                        try {
                          if (r.kind === 'SALE') await softDeleteDailySale(r.raw);
                          else await softDeleteExpense(r.raw);
                          showToast('Moved to Trash (kept 90 days)', 'success');
                          await refresh();
                        } catch (err) {
                          handleError(err, 'Could not delete entry');
                        }
                      },
                    },
                    '🗑'
                  ),
                ]),
            },
          ],
          rows,
          { emptyTitle: 'No entries yet', emptySubtitle: 'Tap Add Sales or Add Expenses above to record for this day.' }
        )
      );
    } catch (err) {
      handleError(err, 'Could not load day detail');
    }
  }

  root.appendChild(
    el('div', { className: 'page-header' }, [
      titleEl,
      el('div', { style: 'display:flex;gap:8px;' }, [
        el('a', { href: '#/add-sales', className: 'btn btn-sm btn-secondary' }, '+ Add Sales'),
        el('a', { href: '#/add-expenses', className: 'btn btn-sm btn-primary' }, '+ Add Expenses'),
      ]),
    ])
  );
  root.appendChild(
    el('div', { className: 'grid-2' }, [
      calendarHost,
      el('div', { style: 'display:flex;flex-direction:column;gap:14px;' }, [
        statsHost,
        el('div', { className: 'card' }, [
          el('div', { className: 'card-header' }, [el('h2', { className: 'card-title' }, 'Transactions')]),
          entriesHost,
        ]),
      ]),
    ])
  );

  await refresh();
}
