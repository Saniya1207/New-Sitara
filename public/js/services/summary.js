/**
 * Rebuilds a day's dailySummaries/{date} document from raw records (cash basis).
 * Also provides pure computeDaySummary() for batched writes.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { toMonthKey } from '../utils/dates.js';

/**
 * Pure calculation of a day's cash-basis summary.
 * @param {string} dateStr YYYY-MM-DD
 * @param {Array} expenses active expenses for dateStr
 * @param {object|null} dailySale dailySales/{dateStr} doc
 * @param {Array} payments active partyPayments for dateStr
 */
export function computeDaySummary(dateStr, expenses = [], dailySale = null, payments = []) {
  const activeExpenses = expenses.filter((e) => !e.deletedAt);
  const activePayments = payments.filter((p) => !p.deletedAt);

  const counterSales =
    dailySale && !dailySale.deletedAt
      ? (Number(dailySale.cash) || 0) + (Number(dailySale.upi) || 0) + (Number(dailySale.card) || 0)
      : 0;

  let customerCollections = 0;
  let supplierPayments = 0;
  for (const p of activePayments) {
    if (p.direction === 'RECEIVED_FROM_CUSTOMER') {
      customerCollections += Number(p.amount) || 0;
    } else if (p.direction === 'PAID_TO_SUPPLIER') {
      supplierPayments += Number(p.amount) || 0;
    }
  }

  let expensePaidAtEntry = 0;
  const byCategory = {};
  for (const e of activeExpenses) {
    const paid = Number(e.paidAtEntry) || 0;
    expensePaidAtEntry += paid;
    if (paid > 0) {
      const cat = e.categoryId || 'uncategorized';
      byCategory[cat] = (byCategory[cat] || 0) + paid;
    }
  }

  if (supplierPayments > 0) {
    byCategory['udhaar-cleared'] = (byCategory['udhaar-cleared'] || 0) + supplierPayments;
  }

  return {
    monthKey: toMonthKey(dateStr),
    salesReceived: counterSales + customerCollections,
    expensesPaid: expensePaidAtEntry + supplierPayments,
    byCategory,
    updatedAt: Date.now(),
    deletedAt: null,
  };
}

/**
 * Fetch raw records for a single date and compute its summary.
 */
export async function fetchAndComputeDaySummary(dateStr) {
  const [expSnap, saleSnap, paySnap] = await Promise.all([
    getDocs(query(collection(db, 'expenses'), where('date', '==', dateStr))),
    getDoc(doc(db, 'dailySales', dateStr)),
    getDocs(query(collection(db, 'partyPayments'), where('date', '==', dateStr))),
  ]);

  const expenses = expSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const dailySale = saleSnap.exists() ? { id: saleSnap.id, ...saleSnap.data() } : null;
  const payments = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  return computeDaySummary(dateStr, expenses, dailySale, payments);
}

/**
 * Rebuild and persist dailySummaries/{dateStr} from Firestore raw records.
 */
export async function rebuildDaySummary(dateStr) {
  const summary = await fetchAndComputeDaySummary(dateStr);
  const batch = writeBatch(db);
  batch.set(doc(db, 'dailySummaries', dateStr), summary);
  await batch.commit();
  return summary;
}
