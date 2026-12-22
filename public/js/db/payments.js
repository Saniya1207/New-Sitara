/**
 * Party payments (supplier udhaar payments & customer udhaar receipts) and creditSales reads.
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
import { computeDaySummary } from '../services/summary.js';
import { addAuditToBatch } from './audit.js';
import { listExpensesByDate } from './expenses.js';

export async function listCreditSales({ monthKey = null, partyId = null, includeDeleted = false } = {}) {
  let q = collection(db, 'creditSales');
  if (monthKey) q = query(q, where('monthKey', '==', monthKey));
  else if (partyId) q = query(q, where('partyId', '==', partyId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((c) => (includeDeleted ? true : !c.deletedAt))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function listPartyPayments({ monthKey = null, partyId = null, includeDeleted = false } = {}) {
  let q = collection(db, 'partyPayments');
  if (monthKey) q = query(q, where('monthKey', '==', monthKey));
  else if (partyId) q = query(q, where('partyId', '==', partyId));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((p) => (includeDeleted ? true : !p.deletedAt))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function recordPartyPayment({
  date,
  partyId,
  direction,
  amount,
  mode = 'Cash',
  note = '',
  allocations = [],
}) {
  const amt = Math.trunc(Number(amount) || 0);
  if (amt <= 0) throw new Error('Payment amount must be greater than 0');
  if (!partyId) throw new Error('Select a party');

  const now = Date.now();
  const monthKey = toMonthKey(date);
  const ref = doc(collection(db, 'partyPayments'));
  const payload = {
    date,
    monthKey,
    partyId,
    direction,
    amount: amt,
    mode,
    note: note.trim(),
    allocations,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const [dayExpenses, saleSnap, dayPaySnap] = await Promise.all([
    listExpensesByDate(date),
    getDoc(doc(db, 'dailySales', date)),
    getDocs(query(collection(db, 'partyPayments'), where('date', '==', date))),
  ]);
  const dayPayments = dayPaySnap.docs.map((d) => ({ id: d.id, ...d.data() })).concat({ id: ref.id, ...payload });
  const summary = computeDaySummary(
    date,
    dayExpenses,
    saleSnap.exists() ? { id: saleSnap.id, ...saleSnap.data() } : null,
    dayPayments
  );

  const batch = writeBatch(db);
  batch.set(ref, payload);
  batch.set(doc(db, 'dailySummaries', date), summary);
  addAuditToBatch(batch, 'partyPayments', ref.id, 'CREATE', null, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function addCustomerCredit({ date, partyId, amount, note = '' }) {
  const amt = Math.trunc(Number(amount) || 0);
  if (amt <= 0) throw new Error('Credit amount must be greater than 0');
  if (!partyId) throw new Error('Select a customer');
  const now = Date.now();
  const ref = doc(collection(db, 'creditSales'));
  const payload = {
    date,
    monthKey: toMonthKey(date),
    partyId,
    amount: amt,
    note: note.trim(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  const batch = writeBatch(db);
  batch.set(ref, payload);
  addAuditToBatch(batch, 'creditSales', ref.id, 'CREATE', null, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}
