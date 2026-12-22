/**
 * Screen 3: Add Expenses (FR-4 to FR-10).
 * Copy Yesterday, Same Weekday, frequent item chips, live running total, Paid/Udhaar/Partly paid.
 */
import { el, clearEl } from '../utils/dom.js';
import { todayIST, yesterdayIST, sameWeekdayLastWeekIST, formatDateDisplay } from '../utils/dates.js';
import { formatRupees } from '../utils/money.js';
import { listItems } from '../db/items.js';
import { listCategories } from '../db/categories.js';
import { listParties } from '../db/parties.js';
import { listExpensesByDate, saveExpenseBatch } from '../db/expenses.js';
import { createExpenseRow } from '../components/expenseRow.js';
import { showToast, handleError } from '../components/toast.js';
import { state, setState } from '../state.js';

export async function renderAddExpenses(root) {
  clearEl(root);
  let selectedDate = state.selectedDate || todayIST();
  let items = [];
  let categories = [];
  let suppliers = [];
  let rows = [createBlankRow()];

  function createBlankRow(prefill = {}) {
    return {
      itemId: prefill.itemId || '',
      itemName: prefill.itemName || '',
      categoryId: prefill.categoryId || 'cat-grocery',
      quantity: prefill.quantity ?? '',
      unit: prefill.unit || '',
      partyId: prefill.partyId || null,
      paymentStatus: prefill.paymentStatus || 'PAID',
      paidAtEntry: prefill.paidAtEntry || 0,
      note: prefill.note || '',
      amount: prefill.amount || 0,
    };
  }

  const pageHeader = el('div', { className: 'page-header' }, [
    el('div', {}, [
      el('h1', { className: 'page-title' }, 'Add Expenses'),
      el('p', { className: 'page-subtitle' }, 'Enter daily purchases. Udhaar and Partly paid require a supplier.'),
    ]),
  ]);

  const dateInput = el('input', {
    type: 'date',
    className: 'input',
    value: selectedDate,
    'aria-label': 'Expense date',
    onChange: () => {
      selectedDate = dateInput.value || todayIST();
      setState({ selectedDate });
    },
  });

  const copyYesterdayBtn = el('button', { type: 'button', className: 'btn btn-secondary btn-sm' }, 'Copy Yesterday');
  const copyWeekdayBtn = el('button', { type: 'button', className: 'btn btn-secondary btn-sm' }, 'Same Weekday');
  const addRowBtn = el('button', { type: 'button', className: 'btn btn-secondary btn-sm' }, '+ Add Row');

  const chipsWrap = el('div', { className: 'quick-chips', style: 'margin-top:10px;' });
  const rowsContainer = el('div', { style: 'margin-top:12px;' });
  const totalText = el('strong', { className: 'num text-gold', style: 'font-size:1.25rem;' }, '₹0');
  const paidText = el('span', { className: 'num text-muted', style: 'font-size:0.88rem;' }, '');
  const saveBtn = el('button', { type: 'button', className: 'btn btn-primary' }, 'Save Expenses');

  function updateTotals() {
    let total = 0;
    let paid = 0;
    for (const r of rows) {
      const amt = Number(r.amount) || 0;
      total += amt;
      if (r.paymentStatus === 'PAID') paid += amt;
      else if (r.paymentStatus === 'PARTIAL') paid += Number(r.paidAtEntry) || 0;
    }
    totalText.textContent = formatRupees(total);
    paidText.textContent = paid !== total ? ` (Paid now: ${formatRupees(paid)})` : '';
  }

  function renderChips() {
    clearEl(chipsWrap);
    const frequent = items.slice(0, 8);
    if (frequent.length === 0) return;
    for (const it of frequent) {
      chipsWrap.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: 'quick-chip',
            onClick: () => {
              const emptyIdx = rows.findIndex((r) => !r.itemName && !r.amount);
              const prefill = {
                itemId: it.id,
                itemName: it.name,
                categoryId: it.categoryId,
                unit: it.defaultUnit || '',
              };
              if (emptyIdx >= 0) rows[emptyIdx] = createBlankRow(prefill);
              else rows.push(createBlankRow(prefill));
              renderRows();
            },
          },
          `+ ${it.name}`
        )
      );
    }
  }

  function renderRows() {
    clearEl(rowsContainer);
    rows.forEach((row, idx) => {
      rowsContainer.appendChild(
        createExpenseRow({
          row,
          items,
          categories,
          suppliers,
          onChange: updateTotals,
          onRemove: () => {
            if (rows.length === 1) {
              rows[0] = createBlankRow();
            } else {
              rows.splice(idx, 1);
            }
            renderRows();
            updateTotals();
          },
          onItemCreated: (created) => {
            items.unshift(created);
            renderChips();
          },
        })
      );
    });
    updateTotals();
  }

  async function prefillFromDate(sourceDate) {
    try {
      const prev = await listExpensesByDate(sourceDate);
      if (prev.length === 0) {
        showToast(`No expenses found on ${formatDateDisplay(sourceDate)}`, 'info');
        return;
      }
      rows = prev.map((e) =>
        createBlankRow({
          itemId: e.itemId,
          itemName: e.itemName,
          categoryId: e.categoryId,
          quantity: e.quantity ?? '',
          unit: e.unit || '',
          partyId: e.partyId || null,
          paymentStatus: e.paymentStatus || 'PAID',
          paidAtEntry: e.amount || 0,
          amount: e.amount || 0,
          note: e.note || '',
        })
      );
      renderRows();
      showToast(`Loaded ${prev.length} rows from ${formatDateDisplay(sourceDate)}`, 'success');
    } catch (err) {
      handleError(err, 'Could not copy expenses');
    }
  }

  copyYesterdayBtn.addEventListener('click', () => prefillFromDate(yesterdayIST(selectedDate)));
  copyWeekdayBtn.addEventListener('click', () => prefillFromDate(sameWeekdayLastWeekIST(selectedDate)));
  addRowBtn.addEventListener('click', () => {
    rows.push(createBlankRow());
    renderRows();
  });

  saveBtn.addEventListener('click', async () => {
    const validRows = rows.filter((r) => r.itemName && Number(r.amount) > 0);
    if (validRows.length === 0) {
      showToast('Enter at least one item and amount.', 'error');
      return;
    }
    for (let i = 0; i < validRows.length; i++) {
      const r = validRows[i];
      if ((r.paymentStatus === 'UNPAID' || r.paymentStatus === 'PARTIAL') && !r.partyId) {
        showToast(`Row "${r.itemName}": select a supplier for Udhaar / Partly paid.`, 'error');
        return;
      }
      if (r.paymentStatus === 'PARTIAL' && (Number(r.paidAtEntry) < 0 || Number(r.paidAtEntry) > Number(r.amount))) {
        showToast(`Row "${r.itemName}": paid amount must be between 0 and total.`, 'error');
        return;
      }
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    try {
      await saveExpenseBatch(selectedDate, validRows);
      showToast(`Saved ${validRows.length} expense ${validRows.length === 1 ? 'row' : 'rows'} for ${formatDateDisplay(selectedDate)}`, 'success');
      rows = [createBlankRow()];
      renderRows();
    } catch (err) {
      handleError(err, 'Failed to save expenses');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Expenses';
    }
  });

  const controlsCard = el('div', { className: 'card' }, [
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:12px;align-items:end;justify-content:space-between;' }, [
      el('label', { className: 'field', style: 'min-width:190px;' }, [
        el('span', { className: 'field-label' }, 'Date'),
        dateInput,
      ]),
      el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;' }, [
        copyYesterdayBtn,
        copyWeekdayBtn,
        addRowBtn,
      ]),
    ]),
    chipsWrap,
    rowsContainer,
    el('div', { className: 'sticky-total-bar' }, [
      el('div', {}, [
        el('span', { className: 'text-muted' }, 'Total: '),
        totalText,
        paidText,
      ]),
      saveBtn,
    ]),
  ]);

  root.appendChild(pageHeader);
  root.appendChild(controlsCard);

  try {
    [items, categories, suppliers] = await Promise.all([
      listItems(),
      listCategories(),
      listParties({ type: 'SUPPLIER' }),
    ]);
    renderChips();
    renderRows();
  } catch (err) {
    handleError(err, 'Failed to load items and suppliers');
  }
}
