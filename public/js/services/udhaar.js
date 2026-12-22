/**
 * Udhaar service: loads parties, expenses, creditSales, partyPayments and builds balances & ledgers.
 */
import { listParties } from '../db/parties.js';
import { listAllExpenses } from '../db/expenses.js';
import { listCreditSales, listPartyPayments } from '../db/payments.js';
import { computePartyBalances } from './reports.js';

export async function fetchAllPartyBalances() {
  const [parties, expenses, creditSales, partyPayments] = await Promise.all([
    listParties(),
    listAllExpenses(),
    listCreditSales(),
    listPartyPayments(),
  ]);
  const balances = computePartyBalances({ parties, expenses, creditSales, partyPayments });
  return { ...balances, parties, expenses, creditSales, partyPayments };
}

/**
 * Build chronological ledger rows for one party with running balance.
 */
export function buildPartyLedger(party, { expenses = [], creditSales = [], partyPayments = [] }) {
  const rows = [];
  const opening = Number(party.openingBalance) || 0;

  if (party.type === 'SUPPLIER' || party.type === 'BOTH') {
    for (const e of expenses) {
      if (e.deletedAt || e.partyId !== party.id) continue;
      const unpaid = (Number(e.amount) || 0) - (Number(e.paidAtEntry) || 0);
      if (unpaid > 0) {
        rows.push({
          date: e.date,
          createdAt: e.createdAt || 0,
          typeLabel: 'Bought on udhaar',
          note: `${e.itemName}${e.note ? ` — ${e.note}` : ''}`,
          delta: unpaid,
          kind: 'DEBIT',
        });
      }
    }
    for (const p of partyPayments) {
      if (p.deletedAt || p.partyId !== party.id || p.direction !== 'PAID_TO_SUPPLIER') continue;
      rows.push({
        date: p.date,
        createdAt: p.createdAt || 0,
        typeLabel: 'Payment made',
        note: `${p.mode || 'Cash'}${p.note ? ` — ${p.note}` : ''}`,
        delta: -(Number(p.amount) || 0),
        kind: 'CREDIT',
      });
    }
  }

  if (party.type === 'CUSTOMER' || party.type === 'BOTH') {
    for (const c of creditSales) {
      if (c.deletedAt || c.partyId !== party.id) continue;
      rows.push({
        date: c.date,
        createdAt: c.createdAt || 0,
        typeLabel: 'Credit given',
        note: c.note || '',
        delta: Number(c.amount) || 0,
        kind: 'DEBIT',
      });
    }
    for (const p of partyPayments) {
      if (p.deletedAt || p.partyId !== party.id || p.direction !== 'RECEIVED_FROM_CUSTOMER') continue;
      rows.push({
        date: p.date,
        createdAt: p.createdAt || 0,
        typeLabel: 'Payment received',
        note: `${p.mode || 'Cash'}${p.note ? ` — ${p.note}` : ''}`,
        delta: -(Number(p.amount) || 0),
        kind: 'CREDIT',
      });
    }
  }

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);

  let balance = opening;
  const ledger = rows.map((r) => {
    balance += r.delta;
    return { ...r, balance };
  });

  return { opening, ledger, closingBalance: balance };
}
