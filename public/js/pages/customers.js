/**
 * Screen 9: Customers (FR-14, FR-16, FR-17).
 * Customer list with pending amount, ageing, WhatsApp wa.me reminder link, Receive Payment.
 */
import { el, clearEl } from '../utils/dom.js';
import { todayIST, daysBetween } from '../utils/dates.js';
import { formatRupees, parseRupeesToPaise, paiseToInputValue } from '../utils/money.js';
import { saveParty, softDeleteParty } from '../db/parties.js';
import { recordPartyPayment, addCustomerCredit } from '../db/payments.js';
import { fetchAllPartyBalances } from '../services/udhaar.js';
import { createDataTable } from '../components/dataTable.js';
import { createStatusChip } from '../components/chip.js';
import { showToast, handleError } from '../components/toast.js';

function buildWhatsAppLink(party, pendingPaise) {
  const digits = String(party.phone || '').replace(/\D/g, '');
  const phone = digits.length === 10 ? `91${digits}` : digits;
  const msg = encodeURIComponent(
    `Namaste ${party.name}, a gentle reminder from New Sitara Restaurant & Caterers: your pending udhaar balance is ${formatRupees(pendingPaise)}. Thank you!`
  );
  return phone ? `https://wa.me/${phone}?text=${msg}` : `https://wa.me/?text=${msg}`;
}

export async function renderCustomersPage(root) {
  clearEl(root);
  let rows = [];
  let searchTerm = '';

  const searchInput = el('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Search customer…',
    onInput: () => {
      searchTerm = searchInput.value.toLowerCase();
      renderTable();
    },
  });

  const tableHost = el('div', { className: 'card' });
  const custSelect = el('select', { className: 'select', 'aria-label': 'Select customer' });
  const payAmtInput = el('input', { type: 'text', inputmode: 'decimal', className: 'input input-num', placeholder: '₹ 0' });
  const payDateInput = el('input', { type: 'date', className: 'input', value: todayIST() });
  const actionTypeSelect = el('select', { className: 'select' }, [
    el('option', { value: 'RECEIVE' }, 'Payment received'),
    el('option', { value: 'CREDIT' }, 'Credit given'),
  ]);
  const submitBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Record');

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
              { name: nameInput.value, phone: phoneInput.value, type: existing?.type || 'CUSTOMER', openingBalance: openPaise },
              existing
            );
            showToast(existing ? 'Customer updated' : 'Customer added', 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err, 'Could not save customer');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Customer' : 'Add Customer'),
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
            label: 'Pending To Receive',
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
              el('div', { style: 'display:inline-flex;gap:6px;flex-wrap:wrap;' }, [
                r.pending > 0
                  ? el(
                      'a',
                      {
                        href: buildWhatsAppLink(r.party, r.pending),
                        target: '_blank',
                        rel: 'noopener noreferrer',
                        className: 'btn btn-sm btn-secondary',
                        title: 'Send WhatsApp reminder',
                      },
                      '💬 Remind'
                    )
                  : null,
                el('a', { href: `#/party-ledger?id=${encodeURIComponent(r.party.id)}`, className: 'btn btn-sm btn-secondary' }, 'Ledger'),
                el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openPartyModal(r.party) }, 'Edit'),
                el(
                  'button',
                  {
                    type: 'button',
                    className: 'btn btn-sm btn-danger',
                    onClick: async () => {
                      if (!confirm(`Move customer "${r.party.name}" to Trash?`)) return;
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
        { emptyTitle: 'No customers yet', emptySubtitle: 'Tap "+ Add Customer" to add a customer.' }
      )
    );
  }

  const formCard = el(
    'form',
    {
      className: 'card',
      style: 'margin-top:16px;',
      onSubmit: async (e) => {
        e.preventDefault();
        const amt = parseRupeesToPaise(payAmtInput.value);
        if (!custSelect.value || Number.isNaN(amt) || amt <= 0) {
          showToast('Select a customer and enter a valid positive amount.', 'error');
          return;
        }
        submitBtn.disabled = true;
        try {
          const dt = payDateInput.value || todayIST();
          if (actionTypeSelect.value === 'RECEIVE') {
            await recordPartyPayment({
              date: dt,
              partyId: custSelect.value,
              direction: 'RECEIVED_FROM_CUSTOMER',
              amount: amt,
              mode: 'Cash',
            });
            showToast('Payment received (added to sales on this date)', 'success');
          } else {
            await addCustomerCredit({ date: dt, partyId: custSelect.value, amount: amt });
            showToast('Customer credit recorded', 'success');
          }
          payAmtInput.value = '';
          await load();
        } catch (err) {
          handleError(err, 'Could not record entry');
        } finally {
          submitBtn.disabled = false;
        }
      },
    },
    [
      el('h3', { className: 'card-title', style: 'margin-bottom:12px;' }, 'Receive Payment / Add Credit'),
      el('div', { className: 'grid-4', style: 'align-items:end;' }, [
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Customer'), custSelect]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Type'), actionTypeSelect]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Amount (₹)'), payAmtInput]),
        el('div', { style: 'display:flex;gap:8px;' }, [payDateInput, submitBtn]),
      ]),
    ]
  );

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Customers'),
      el('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: () => openPartyModal() }, '+ Add Customer'),
    ])
  );
  root.appendChild(el('div', { style: 'margin-bottom:12px;' }, searchInput));
  root.appendChild(tableHost);
  root.appendChild(formCard);

  async function load() {
    try {
      const res = await fetchAllPartyBalances();
      rows = res.customers;
      clearEl(custSelect);
      custSelect.appendChild(el('option', { value: '' }, 'Select Customer'));
      for (const r of rows) {
        custSelect.appendChild(el('option', { value: r.party.id }, `${r.party.name} (${formatRupees(r.pending)})`));
      }
      renderTable();
    } catch (err) {
      handleError(err, 'Could not load customers');
    }
  }

  await load();
}
