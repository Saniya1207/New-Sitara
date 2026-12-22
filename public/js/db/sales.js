/**
 * Daily Sales (one doc per date: dailySales/{YYYY-MM-DD}) and Customer Credit Sales.
 * Cash-basis rule: creditSales never add to dailySales.totalSale.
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

export async function getDailySale(dateStr) {
  const snap = await getDoc(doc(db, 'dailySales', dateStr));
  if (!snap.exists()) return null;
  const data = { id: snap.id, ...snap.data() };
  return data.deletedAt ? null : data;
}

export async function listDailySalesByMonth(monthKey, { includeDeleted = false } = {}) {
  const q = query(collection(db, 'dailySales'), where('monthKey', '==', monthKey));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((s) => (includeDeleted ? true : !s.deletedAt))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export async function saveDailySale(dateStr, data, creditRow = null) {
  const now = Date.now();
  const monthKey = toMonthKey(dateStr);
  const cash = Math.trunc(Number(data.cash) || 0);
  const upi = Math.trunc(Number(data.upi) || 0);
  const card = Math.trunc(Number(data.card) || 0);
  const totalSale = cash + upi + card;

  if (cash < 0 || upi < 0 || card < 0 || totalSale < 0) {
    throw new Error('Sales amounts cannot be negative');
  }

  const existingSnap = await getDoc(doc(db, 'dailySales', dateStr));
  const existing = existingSnap.exists() ? { id: existingSnap.id, ...existingSnap.data() } : null;

  const payload = {
    monthKey,
    cash,
    upi,
    card,
    totalSale,
    cashCounted: data.cashCounted !== null && data.cashCounted !== undefined && data.cashCounted !== ''
      ? Math.trunc(Number(data.cashCounted))
      : null,
    note: (data.note || '').trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
  };

  const [dayExpenses, paySnap] = await Promise.all([
    listExpensesByDate(dateStr),
    getDocs(query(collection(db, 'partyPayments'), where('date', '==', dateStr))),
  ]);
  const payments = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const summary = computeDaySummary(dateStr, dayExpenses, { id: dateStr, ...payload }, payments);

  const batch = writeBatch(db);
  batch.set(doc(db, 'dailySales', dateStr), payload);
  batch.set(doc(db, 'dailySummaries', dateStr), summary);
  addAuditToBatch(batch, 'dailySales', dateStr, existing ? 'UPDATE' : 'CREATE', existing, payload);

  if (creditRow && Number(creditRow.amount) > 0) {
    if (!creditRow.partyId) throw new Error('Select a customer for Customer Credit');
    const cRef = doc(collection(db, 'creditSales'));
    const cPayload = {
      date: dateStr,
      monthKey,
      partyId: creditRow.partyId,
      amount: Math.trunc(Number(creditRow.amount)),
      note: (creditRow.note || '').trim(),
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    batch.set(cRef, cPayload);
    addAuditToBatch(batch, 'creditSales', cRef.id, 'CREATE', null, cPayload);
  }

  await batch.commit();
  return { id: dateStr, ...payload };
}

export async function softDeleteDailySale(existing) {
  const now = Date.now();
  const [dayExpenses, paySnap] = await Promise.all([
    listExpensesByDate(existing.id),
    getDocs(query(collection(db, 'partyPayments'), where('date', '==', existing.id))),
  ]);
  const payments = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const summary = computeDaySummary(existing.id, dayExpenses, null, payments);

  const batch = writeBatch(db);
  batch.update(doc(db, 'dailySales', existing.id), { deletedAt: now, updatedAt: now });
  batch.set(doc(db, 'dailySummaries', existing.id), summary);
  addAuditToBatch(batch, 'dailySales', existing.id, 'DELETE', existing, { deletedAt: now });
  await batch.commit();
}
