/**
 * Single expense entry row (desktop grid + mobile "More" toggle for qty/unit/note).
 */
import { el } from '../utils/dom.js';
import { parseRupeesToPaise, paiseToInputValue } from '../utils/money.js';
import { createItemPicker } from './itemPicker.js';

export function createExpenseRow({
  row,
  items,
  categories,
  suppliers,
  onChange,
  onRemove,
  onItemCreated,
}) {
  const container = el('div', { className: 'expense-grid-row' });

  const itemPicker = createItemPicker({
    items,
    categories,
    selectedItem: items.find((i) => i.id === row.itemId) || (row.itemName ? { id: row.itemId, name: row.itemName } : null),
    onSelect: (it) => {
      row.itemId = it.id;
      row.itemName = it.name;
      row.categoryId = it.categoryId;
      if (!row.unit && it.defaultUnit) {
        row.unit = it.defaultUnit;
        unitInput.value = it.defaultUnit;
      }
      onChange && onChange();
    },
    onItemCreated,
  });

  const qtyInput = el('input', {
    type: 'number',
    step: 'any',
    min: '0',
    inputmode: 'decimal',
    className: 'input input-num',
    placeholder: 'Qty',
    value: row.quantity ?? '',
    'aria-label': 'Quantity',
    onInput: () => {
      row.quantity = qtyInput.value;
      onChange && onChange();
    },
  });

  const unitInput = el('input', {
    type: 'text',
    className: 'input',
    placeholder: 'Unit',
    value: row.unit || '',
    'aria-label': 'Unit',
    onInput: () => {
      row.unit = unitInput.value;
      onChange && onChange();
    },
  });

  const supplierSelect = el(
    'select',
    {
      className: 'select',
      'aria-label': 'Supplier',
      onChange: () => {
        row.partyId = supplierSelect.value || null;
        onChange && onChange();
      },
    },
    [
      el('option', { value: '' }, 'Select Supplier'),
      ...suppliers.map((s) =>
        el('option', { value: s.id, selected: s.id === row.partyId }, s.name)
      ),
    ]
  );

  const noteInput = el('input', {
    type: 'text',
    className: 'input',
    placeholder: 'Note (optional)',
    value: row.note || '',
    'aria-label': 'Note',
    onInput: () => {
      row.note = noteInput.value;
      onChange && onChange();
    },
  });

  const paidInput = el('input', {
    type: 'text',
    inputmode: 'decimal',
    className: 'input input-num',
    placeholder: 'Paid ₹',
    value: row.paidAtEntry ? paiseToInputValue(row.paidAtEntry) : '',
    'aria-label': 'Paid at entry',
    style: row.paymentStatus === 'PARTIAL' ? '' : 'display:none;',
    onInput: () => {
      const p = parseRupeesToPaise(paidInput.value);
      row.paidAtEntry = Number.isNaN(p) ? 0 : p;
      onChange && onChange();
    },
  });

  const statusSelect = el(
    'select',
    {
      className: 'select',
      'aria-label': 'Payment status',
      onChange: () => {
        row.paymentStatus = statusSelect.value;
        paidInput.style.display = row.paymentStatus === 'PARTIAL' ? '' : 'none';
        if (row.paymentStatus === 'PAID') row.paidAtEntry = row.amount || 0;
        else if (row.paymentStatus === 'UNPAID') row.paidAtEntry = 0;
        onChange && onChange();
      },
    },
    [
      el('option', { value: 'PAID', selected: row.paymentStatus === 'PAID' }, 'Paid'),
      el('option', { value: 'UNPAID', selected: row.paymentStatus === 'UNPAID' }, 'Udhaar'),
      el('option', { value: 'PARTIAL', selected: row.paymentStatus === 'PARTIAL' }, 'Partly paid'),
    ]
  );

  const amountInput = el('input', {
    type: 'text',
    inputmode: 'decimal',
    className: 'input input-num',
    placeholder: '₹ 0',
    value: row.amount ? paiseToInputValue(row.amount) : '',
    'aria-label': 'Amount in rupees',
    onInput: () => {
      const p = parseRupeesToPaise(amountInput.value);
      row.amount = Number.isNaN(p) ? 0 : p;
      if (row.paymentStatus === 'PAID') row.paidAtEntry = row.amount;
      onChange && onChange();
    },
  });

  const removeBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-icon btn-danger',
      'aria-label': 'Remove row',
      onClick: () => onRemove && onRemove(),
    },
    '🗑'
  );

  // Mobile "More" toggle for qty, unit, note (PRD §13.4 #3)
  let moreOpen = Boolean(row.quantity || row.unit || row.note);
  const moreFields = [qtyInput, unitInput, noteInput];
  function syncMoreVisibility() {
    const isMobile = window.innerWidth < 1024;
    for (const f of moreFields) {
      f.style.display = isMobile && !moreOpen ? 'none' : '';
    }
  }
  const moreBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-sm btn-secondary',
      style: window.innerWidth >= 1024 ? 'display:none;' : '',
      onClick: () => {
        moreOpen = !moreOpen;
        moreBtn.textContent = moreOpen ? 'Less' : 'More (Qty, Unit, Note)';
        syncMoreVisibility();
      },
    },
    moreOpen ? 'Less' : 'More (Qty, Unit, Note)'
  );
  syncMoreVisibility();

  itemPicker.el.classList.add('col-span-2');

  container.appendChild(el('div', { className: 'field col-span-2' }, [el('span', { className: 'field-label mobile-only' }, 'Item'), itemPicker.el]));
  container.appendChild(el('div', { className: 'field' }, [el('span', { className: 'field-label mobile-only' }, 'Amount (₹)'), amountInput]));
  container.appendChild(el('div', { className: 'field' }, [el('span', { className: 'field-label mobile-only' }, 'Status'), statusSelect, paidInput]));
  container.appendChild(el('div', { className: 'field col-span-2' }, [el('span', { className: 'field-label mobile-only' }, 'Supplier'), supplierSelect]));
  container.appendChild(qtyInput);
  container.appendChild(unitInput);
  container.appendChild(noteInput);
  container.appendChild(el('div', { style: 'display:flex;gap:8px;align-items:center;' }, [moreBtn, removeBtn]));

  return container;
}
