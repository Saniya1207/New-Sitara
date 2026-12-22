/**
 * Screen 8: Suppliers (FR-14, FR-15, FR-17).
 * Supplier list with opening balance, pending amount, ageing; Record Payment.
 */
import { el, clearEl } from '../utils/dom.js';
import { todayIST, daysBetween } from '../utils/dates.js';
import { formatRupees, parseRupeesToPaise, paiseToInputValue } from '../utils/money.js';
import { saveParty, softDeleteParty } from '../db/parties.js';
import { recordPartyPayment } from '../db/payments.js';
import { fetchAllPartyBalances } from '../services/udhaar.js';
import { createDataTable } from '../components/dataTable.js';
import { createStatusChip } from '../components/chip.js';
import { showToast, handleError } from '../components/toast.js';

export async function renderSuppliersPage(root) {
  clearEl(root);
  let rows = [];
  let searchTerm = '';

  const searchInput = el('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Search supplier…',
    onInput: () => {
      searchTerm = searchInput.value.toLowerCase();
      renderTable();
    },
  });

  const tableHost = el('div', { className: 'card' });
  const supSelect = el('select', { className: 'select', 'aria-label': 'Select supplier' });
  const payAmtInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '₹ 0' });
  const payDateInput = el('input', { type: 'date', className: 'input', value: todayIST() });
  const payModeSelect = el('select', { className: 'select' }, [
    el('option', { value: 'Cash' }, 'Cash'),
    el('option', { value: 'UPI' }, 'UPI'),
    el('option', { value: 'Bank' }, 'Bank'),
  ]);
  const recordBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Record Payment');

  function openPartyModal(existing = null) {
    const nameInput = el('input', { type: 'text', className: 'input', value: existing?.name || '', required: true });
    const phoneInput = el('input', { type: 'tel', className: 'input', value: existing?.phone || '' });
    const openInput = el('input', {
      type: 'text',
      inputmode: 'decimal',
      className: 'input input-num',
      value: existing?.openingBalance ? paiseToInputValue(existing.openingBalance) : '0',
    });
    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const openPaise = parseRupeesToPaise(openInput.value);
          if (Number.isNaN(openPaise) || openPaise < 0) {
            showToast('Invalid opening balance', 'error');
            return;
          }
          saveBtn.disabled = true;
          try {
            await saveParty(
              { name: nameInput.value, phone: phoneInput.value, type: existing?.type || 'SUPPLIER', openingBalance: openPaise },
              existing
            );
            showToast(existing ? 'Supplier updated' : 'Supplier added', 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err, 'Could not save supplier');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Supplier' : 'Add Supplier'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Name *'), nameInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Phone'), phoneInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Opening Balance (₹)'), openInput]),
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

  function renderTable() {
    clearEl(tableHost);
    const filtered = rows.filter((r) => !searchTerm || r.party.name.toLowerCase().includes(searchTerm));
    tableHost.appendChild(
      createDataTable(
        [
          {
            key: 'name',
            label: 'Name',
            render: (r) =>
              el('a', { href: `#/party-ledger?id=${encodeURIComponent(r.party.id)}`, className: 'text-gold' }, r.party.name),
          },
          { key: 'phone', label: 'Phone', render: (r) => r.party.phone || '—' },
          { key: 'opening', label: 'Opening Bal.', align: 'right', render: (r) => formatRupees(r.opening) },
          {
            key: 'pending',
            label: 'Pending To Pay',
            align: 'right',
            render: (r) =>
              el('span', { className: r.pending > 0 ? 'text-bad' : 'text-good' }, formatRupees(r.pending)),
          },
          {
            key: 'ageing',
            label: 'Ageing',
            render: (r) =>
              r.pending > 0
                ? (r.oldestDate ? `${daysBetween(r.oldestDate)}d` : 'Opening')
                : createStatusChip('PAID'),
          },
          {
            key: 'actions',
            label: 'Action',
            align: 'right',
            render: (r) =>
              el('div', { style: 'display:inline-flex;gap:6px;' }, [
                el('a', { href: `#/party-ledger?id=${encodeURIComponent(r.party.id)}`, className: 'btn btn-sm btn-secondary' }, 'Ledger'),
                el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openPartyModal(r.party) }, 'Edit'),
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-sm btn-danger',
                    onClick: async () => {
                      if (!confirm(`Move supplier "${r.party.name}" to Trash?`)) return;
                      try {
                        await softDeleteParty(r.party);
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
        filtered,
        { emptyTitle: 'No suppliers yet', emptySubtitle: 'Tap "+ Add Supplier" to add your first supplier.' }
      )
    );
  }

  const payForm = el(
    'form',
    {
      className: 'card',
      style: 'margin-top:16px;',
      onSubmit: async (e) => {
        e.preventDefault();
        const amt = parseRupeesToPaise(payAmtInput.value);
        if (!supSelect.value || Number.isNaN(amt) || amt <= 0) {
          showToast('Select a supplier and enter a valid positive amount.', 'error');
          return;
        }
        recordBtn.disabled = true;
        try {
          await recordPartyPayment({
            date: payDateInput.value || todayIST(),
            partyId: supSelect.value,
            direction: 'PAID_TO_SUPPLIER',
            amount: amt,
            mode: payModeSelect.value,
          });
          payAmtInput.value = '';
          showToast('Supplier payment recorded', 'success');
          await load();
        } catch (err) {
          handleError(err, 'Could not record payment');
        } finally {
          recordBtn.disabled = false;
        }
      },
    },
    [
      el('h3', { className: 'card-title', style: 'margin-bottom:12px;' }, 'Record Payment to Supplier'),
      el('div', { className: 'grid-4', style: 'align-items:end;' }, [
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Supplier'), supSelect]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Amount (₹)'), payAmtInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Date'), payDateInput]),
        el('div', { style: 'display:flex;gap:8px;' }, [payModeSelect, recordBtn]),
      ]),
    ]
  );

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Suppliers'),
      el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: () => openPartyModal() }, '+ Add Supplier'),
    ])
  );
  root.appendChild(el('div', { style: 'margin-bottom:12px;' }, searchInput));
  root.appendChild(tableHost);
  root.appendChild(payForm);

  async function load() {
    try {
      const res = await fetchAllPartyBalances();
      rows = res.suppliers;
      clearEl(supSelect);
      supSelect.appendChild(el('option', { value: '' }, 'Select Supplier'));
      for (const r of rows) {
        supSelect.appendChild(el('option', { value: r.party.id }, `${r.party.name} (${formatRupees(r.pending)})`));
      }
      renderTable();
    } catch (err) {
      handleError(err, 'Could not load suppliers');
    }
  }

  await load();
}
