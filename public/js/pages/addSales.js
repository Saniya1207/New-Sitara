/**
 * Screen 4: Add Sales (FR-11, FR-12, FR-13).
 * Default: Cash / UPI / Card split, with optional "type single total" mode.
 * Customer Credit (optional) creates creditSales record ONLY and NEVER adds to Total Sales.
 */
import { el, clearEl } from '../utils/dom.js';
import { todayIST, formatDateDisplay } from '../utils/dates.js';
import { parseRupeesToPaise, paiseToInputValue, formatRupees } from '../utils/money.js';
import { getDailySale, saveDailySale } from '../db/sales.js';
import { listParties } from '../db/parties.js';
import { showToast, handleError } from '../components/toast.js';
import { state, setState } from '../state.js';

export async function renderAddSales(root) {
  clearEl(root);
  let selectedDate = state.selectedDate || todayIST();
  let singleTotalMode = false;

  const dateInput = el('input', {
    type: 'date',
    className: 'input',
    value: selectedDate,
    'aria-label': 'Sales date',
  });

  const cashInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '0' });
  const upiInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '0' });
  const cardInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '0' });
  const singleTotalInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '0' });

  const customerSelect = el('select', { className: 'select', 'aria-label': 'Customer for credit' }, [
    el('option', { value: '' }, 'No customer credit'),
  ]);
  const creditAmountInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '0' });
  const creditNoteInput = el('input', { type: 'text', className: 'input', placeholder: 'Credit note (optional)' });

  const cashCountedInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: 'Optional' });
  const noteInput = el('input', { type: 'text', className: 'input', placeholder: 'Day note (optional)' });

  const totalDisplay = el('div', { className: 'stat-value is-good', style: 'font-size:1.8rem;' }, '₹0');
  const mismatchHint = el('div', { className: 'text-muted', style: 'font-size:0.84rem;margin-top:4px;' }, '');
  const saveBtn = el('button', { type: 'button', className: 'btn btn-primary' }, 'Save Sales');

  const splitBox = el('div', { className: 'sales-mode-cards' }, [
    el('div', { className: 'card' }, [
      el('label', { className: 'field' }, [el('span', { className: 'field-label' }, '💵 Cash (₹)'), cashInput]),
    ]),
    el('div', { className: 'card' }, [
      el('label', { className: 'field' }, [el('span', { className: 'field-label' }, '📱 UPI / Online (₹)'), upiInput]),
    ]),
    el('div', { className: 'card' }, [
      el('label', { className: 'field' }, [el('span', { className: 'field-label' }, '💳 Card (₹)'), cardInput]),
    ]),
  ]);

  const singleBox = el('div', { className: 'card hidden' }, [
    el('label', { className: 'field' }, [
      el('span', { className: 'field-label' }, 'Total Cash / Single Total (₹)'),
      singleTotalInput,
    ]),
  ]);

  const modeToggleBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-sm btn-secondary',
      onClick: () => {
        singleTotalMode = !singleTotalMode;
        splitBox.classList.toggle('hidden', singleTotalMode);
        singleBox.classList.toggle('hidden', !singleTotalMode);
        modeToggleBtn.textContent = singleTotalMode ? 'Switch to Cash / UPI / Card' : 'Type single total';
        recalc();
      },
    },
    'Type single total'
  );

  function getAmounts() {
    if (singleTotalMode) {
      const cash = parseRupeesToPaise(singleTotalInput.value);
      return { cash: Number.isNaN(cash) ? 0 : cash, upi: 0, card: 0 };
    }
    const cash = parseRupeesToPaise(cashInput.value);
    const upi = parseRupeesToPaise(upiInput.value);
    const card = parseRupeesToPaise(cardInput.value);
    return {
      cash: Number.isNaN(cash) ? 0 : cash,
      upi: Number.isNaN(upi) ? 0 : upi,
      card: Number.isNaN(card) ? 0 : card,
    };
  }

  function recalc() {
    const { cash, upi, card } = getAmounts();
    const total = cash + upi + card;
    totalDisplay.textContent = formatRupees(total);
    const counted = parseRupeesToPaise(cashCountedInput.value);
    if (cashCountedInput.value.trim() && !Number.isNaN(counted)) {
      const diff = counted - cash;
      mismatchHint.textContent = diff === 0
        ? 'Closing cash matches Cash sales.'
        : `Cash difference vs Cash sales: ${formatRupees(diff, { showSign: true })}`;
      mismatchHint.className = diff === 0 ? 'text-good' : 'text-bad';
    } else {
      mismatchHint.textContent = '';
    }
  }

  for (const inp of [cashInput, upiInput, cardInput, singleTotalInput, cashCountedInput]) {
    inp.addEventListener('input', recalc);
  }

  async function loadDate(dateStr) {
    try {
      const existing = await getDailySale(dateStr);
      if (existing) {
        cashInput.value = existing.cash ? paiseToInputValue(existing.cash) : '';
        upiInput.value = existing.upi ? paiseToInputValue(existing.upi) : '';
        cardInput.value = existing.card ? paiseToInputValue(existing.card) : '';
        singleTotalInput.value = existing.totalSale ? paiseToInputValue(existing.totalSale) : '';
        cashCountedInput.value = existing.cashCounted != null ? paiseToInputValue(existing.cashCounted) : '';
        noteInput.value = existing.note || '';
      } else {
        cashInput.value = '';
        upiInput.value = '';
        cardInput.value = '';
        singleTotalInput.value = '';
        cashCountedInput.value = '';
        noteInput.value = '';
      }
      recalc();
    } catch (err) {
      handleError(err, 'Could not load sales for date');
    }
  }

  dateInput.addEventListener('change', () => {
    selectedDate = dateInput.value || todayIST();
    setState({ selectedDate });
    loadDate(selectedDate);
  });

  saveBtn.addEventListener('click', async () => {
    const { cash, upi, card } = getAmounts();
    if (cash < 0 || upi < 0 || card < 0) {
      showToast('Amounts cannot be negative.', 'error');
      return;
    }
    const creditAmt = parseRupeesToPaise(creditAmountInput.value);
    if (creditAmountInput.value.trim() && (Number.isNaN(creditAmt) || creditAmt < 0)) {
      showToast('Enter a valid customer credit amount.', 'error');
      return;
    }
    if (creditAmt > 0 && !customerSelect.value) {
      showToast('Select a customer for Customer Credit.', 'error');
      return;
    }

    const counted = cashCountedInput.value.trim() ? parseRupeesToPaise(cashCountedInput.value) : null;
    if (counted !== null && (Number.isNaN(counted) || counted < 0)) {
      showToast('Invalid closing cash amount.', 'error');
      return;
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    try {
      const creditRow = creditAmt > 0
        ? { partyId: customerSelect.value, amount: creditAmt, note: creditNoteInput.value }
        : null;
      await saveDailySale(selectedDate, { cash, upi, card, cashCounted: counted, note: noteInput.value }, creditRow);
      creditAmountInput.value = '';
      creditNoteInput.value = '';
      customerSelect.value = '';
      showToast(`Sales saved for ${formatDateDisplay(selectedDate)}`, 'success');
    } catch (err) {
      handleError(err, 'Failed to save sales');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Sales';
    }
  });

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('div', {}, [
        el('h1', { className: 'page-title' }, 'Add Sales'),
        el('p', { className: 'page-subtitle' }, 'Total Sales = Cash + UPI + Card. Customer credit is tracked separately.'),
      ]),
      modeToggleBtn,
    ])
  );

  root.appendChild(
    el('div', { className: 'card', style: 'display:flex;flex-direction:column;gap:16px;' }, [
      el('div', { style: 'max-width:220px;' }, [
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Date'), dateInput]),
      ]),
      splitBox,
      singleBox,
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'card', style: 'background:#201C18;' }, [
          el('div', { className: 'card-title', style: 'margin-bottom:8px;font-size:0.95rem;' }, 'Customer Credit (Optional)'),
          el('p', { className: 'text-muted', style: 'font-size:0.8rem;margin:0 0 10px;' }, 'Creates a customer udhaar entry only. Not added to Total Sales.'),
          el('div', { style: 'display:flex;flex-direction:column;gap:8px;' }, [
            customerSelect,
            creditAmountInput,
            creditNoteInput,
          ]),
        ]),
        el('div', { className: 'card', style: 'background:#201C18;display:flex;flex-direction:column;gap:10px;' }, [
          el('label', { className: 'field' }, [
            el('span', { className: 'field-label' }, 'Closing Cash Counted (Optional)'),
            cashCountedInput,
          ]),
          mismatchHint,
          el('label', { className: 'field' }, [
            el('span', { className: 'field-label' }, 'Note'),
            noteInput,
          ]),
        ]),
      ]),
      el('div', { className: 'sticky-total-bar' }, [
        el('div', {}, [
          el('span', { className: 'text-muted' }, 'Total Sales: '),
          totalDisplay,
        ]),
        saveBtn,
      ]),
    ])
  );

  try {
    const customers = await listParties({ type: 'CUSTOMER' });
    for (const c of customers) {
      customerSelect.appendChild(el('option', { value: c.id }, c.name));
    }
    await loadDate(selectedDate);
  } catch (err) {
    handleError(err, 'Failed to load customers');
  }
}
