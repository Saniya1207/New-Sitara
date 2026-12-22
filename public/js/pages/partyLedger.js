/**
 * Screen 10: Party Ledger (FR-18).
 * Customers: "Credit given" / "Payment received".
 * Suppliers: "Bought on udhaar" / "Payment made".
 */
import { el, clearEl } from '../utils/dom.js';
import { formatDateDisplay } from '../utils/dates.js';
import { formatRupees } from '../utils/money.js';
import { fetchAllPartyBalances, buildPartyLedger } from '../services/udhaar.js';
import { createDataTable } from '../components/dataTable.js';
import { handleError } from '../components/toast.js';

export async function renderPartyLedgerPage(root, params = {}) {
  clearEl(root);
  const partySelect = el('select', { className: 'select', style: 'max-width:300px;', 'aria-label': 'Select party' });
  const summaryEl = el('div', { className: 'card', style: 'margin-bottom:16px;' });
  const tableHost = el('div', { className: 'card' });

  let bundle = null;
  let selectedId = params.id || '';

  function renderSelected() {
    clearEl(summaryEl);
    clearEl(tableHost);
    if (!bundle || bundle.parties.length === 0) {
      summaryEl.appendChild(el('div', { className: 'text-muted' }, 'No parties yet. Add a supplier or customer first.'));
      return;
    }
    const party = bundle.parties.find((p) => p.id === selectedId) || bundle.parties[0];
    selectedId = party.id;
    partySelect.value = selectedId;

    const { opening, ledger, closingBalance } = buildPartyLedger(party, bundle);

    summaryEl.appendChild(
      el('div', { style: 'display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;align-items:center;' }, [
        el('div', {}, [
          el('h2', { className: 'card-title' }, `${party.name} (${party.type})`),
          party.phone ? el('div', { className: 'text-muted', style: 'font-size:0.86rem;' }, party.phone) : null,
        ]),
        el('div', { style: 'display:flex;gap:18px;flex-wrap:wrap;' }, [
          el('div', {}, [el('span', { className: 'text-muted' }, 'Opening: '), el('strong', { className: 'num' }, formatRupees(opening))]),
          el('div', {}, [
            el('span', { className: 'text-muted' }, 'Pending Balance: '),
            el('strong', { className: `num ${closingBalance > 0 ? 'text-bad' : 'text-good'}` }, formatRupees(closingBalance)),
          ]),
        ]),
      ])
    );

    tableHost.appendChild(
      createDataTable(
        [
          { key: 'date', label: 'Date', render: (r) => formatDateDisplay(r.date) },
          { key: 'typeLabel', label: 'Type' },
          { key: 'note', label: 'Details', render: (r) => r.note || '—' },
          {
            key: 'delta',
            label: 'Amount',
            align: 'right',
            render: (r) =>
              el('span', { className: r.delta >= 0 ? 'text-good' : 'text-bad' }, formatRupees(r.delta, { showSign: true })),
          },
          { key: 'balance', label: 'Balance', align: 'right', render: (r) => formatRupees(r.balance) },
        ],
        ledger,
        { emptyTitle: 'No transactions yet' }
      )
    );
  }

  partySelect.addEventListener('change', () => {
    selectedId = partySelect.value;
    renderSelected();
  });

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Party Ledger'),
      el('div', { style: 'display:flex;gap:8px;align-items:center;' }, [
        partySelect,
        el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => history.back() }, 'Back'),
      ]),
    ])
  );
  root.appendChild(summaryEl);
  root.appendChild(tableHost);

  try {
    bundle = await fetchAllPartyBalances();
    clearEl(partySelect);
    for (const p of bundle.parties) {
      partySelect.appendChild(el('option', { value: p.id }, `${p.name} (${p.type})`));
    }
    renderSelected();
  } catch (err) {
    handleError(err, 'Could not load party ledger');
  }
}
