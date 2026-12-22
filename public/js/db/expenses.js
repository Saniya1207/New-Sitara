/**
 * Expenses CRUD (daily entry grid, soft delete, summary sync in same batch).
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  increment,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { toMonthKey } from '../utils/dates.js';
import { computeDaySummary } from '../services/summary.js';
import { addAuditToBatch } from './audit.js';

export async function listExpensesByDate(dateStr, { includeDeleted = false } = {}) {
  const q = query(collection(db, 'expenses'), where('date', '==', dateStr));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((e) => (includeDeleted ? true : !e.deletedAt))
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

export async function listExpensesByMonth(monthKey, { includeDeleted = false } = {}) {
  const q = query(collection(db, 'expenses'), where('monthKey', '==', monthKey));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((e) => (includeDeleted ? true : !e.deletedAt))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0));
}

export async function listAllExpenses({ includeDeleted = false } = {}) {
  const snap = await getDocs(collection(db, 'expenses'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((e) => (includeDeleted ? true : !e.deletedAt));
}

/**
 * Save a batch of new expense rows for a given date, updating item usage counts,
 * dailySummaries/{dateStr}, and auditLog in the same batched write.
 */
export async function saveExpenseBatch(dateStr, rows) {
  if (!rows || rows.length === 0) return [];
  const now = Date.now();
  const monthKey = toMonthKey(dateStr);

  // Fetch existing day records so we can recompute dailySummaries/{dateStr}
  const [existingExpenses, saleSnap, paySnap] = await Promise.all([
    listExpensesByDate(dateStr),
    getDoc(doc(db, 'dailySales', dateStr)),
    getDocs(query(collection(db, 'partyPayments'), where('date', '==', dateStr))),
  ]);
  const dailySale = saleSnap.exists() ? { id: saleSnap.id, ...saleSnap.data() } : null;
  const payments = paySnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const newDocs = rows.map((r, idx) => {
    const amount = Math.trunc(Number(r.amount) || 0);
    const status = r.paymentStatus || 'PAID';
    let paidAtEntry = amount;
    if (status === 'UNPAID') paidAtEntry = 0;
    else if (status === 'PARTIAL') paidAtEntry = Math.trunc(Number(r.paidAtEntry) || 0);

    if (amount <= 0) throw new Error(`Row ${idx + 1}: amount must be greater than 0`);
    if (paidAtEntry < 0 || paidAtEntry > amount) {
      throw new Error(`Row ${idx + 1}: paid amount must be between 0 and total amount`);
    }
    if ((status === 'UNPAID' || status === 'PARTIAL') && !r.partyId) {
      throw new Error(`Row ${idx + 1}: supplier is required for Udhaar or Partly paid`);
    }

    const ref = doc(collection(db, 'expenses'));
    return {
      ref,
      data: {
        date: dateStr,
        monthKey,
        itemId: r.itemId,
        itemName: r.itemName,
        categoryId: r.categoryId || 'cat-grocery',
        amount,
        quantity: r.quantity !== '' && r.quantity !== undefined && r.quantity !== null ? Number(r.quantity) : null,
        unit: (r.unit || '').trim(),
        partyId: r.partyId || null,
        paymentStatus: status,
        paidAtEntry,
        note: (r.note || '').trim(),
        createdAt: now + idx,
        updatedAt: now,
        deletedAt: null,
      },
    };
  });

  // Chunk into batches of 8 expense rows if needed to stay well within Firestore Rules get() limits
  const CHUNK_SIZE = 8;
  const saved = [];
  let runningExpenses = [...existingExpenses];

  for (let i = 0; i < newDocs.length; i += CHUNK_SIZE) {
    const chunk = newDocs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      batch.set(item.ref, item.data);
      if (item.data.itemId) {
        batch.update(doc(db, 'items', item.data.itemId), {
          usageCount: increment(1),
          updatedAt: now,
        });
      }
      runningExpenses.push({ id: item.ref.id, ...item.data });
      saved.push({ id: item.ref.id, ...item.data });
    }
    const summary = computeDaySummary(dateStr, runningExpenses, dailySale, payments);
    batch.set(doc(db, 'dailySummaries', dateStr), summary);
    addAuditToBatch(batch, 'expenses', dateStr, 'BATCH_CREATE', null, {
      date: dateStr,
      count: chunk.length,
    });
    await batch.commit();
  }

  return saved;
}

export async function updateExpense(existing, patch) {
  const now = Date.now();
  const newDate = patch.date || existing.date;
  const amount = Math.trunc(Number(patch.amount ?? existing.amount));
  const status = patch.paymentStatus ?? existing.paymentStatus;
  let paidAtEntry = amount;
  if (status === 'UNPAID') paidAtEntry = 0;
  else if (status === 'PARTIAL') paidAtEntry = Math.trunc(Number(patch.paidAtEntry ?? existing.paidAtEntry));

  if (amount <= 0) throw new Error('Amount must be greater than 0');
  if (paidAtEntry < 0 || paidAtEntry > amount) throw new Error('Paid amount invalid');
  if ((status === 'UNPAID' || status === 'PARTIAL') && !(patch.partyId ?? existing.partyId)) {
    throw new Error('Supplier is required for Udhaar or Partly paid');
  }

  const updated = {
    ...existing,
    date: newDate,
    monthKey: toMonthKey(newDate),
    itemId: patch.itemId ?? existing.itemId,
    itemName: patch.itemName ?? existing.itemName,
    categoryId: patch.categoryId ?? existing.categoryId,
    amount,
    quantity: patch.quantity !== undefined ? (patch.quantity === '' || patch.quantity === null ? null : Number(patch.quantity)) : existing.quantity,
    unit: (patch.unit ?? existing.unit ?? '').trim(),
    partyId: patch.partyId !== undefined ? (patch.partyId || null) : existing.partyId,
    paymentStatus: status,
    paidAtEntry,
    note: (patch.note ?? existing.note ?? '').trim(),
    updatedAt: now,
  };
  const { id, ...payload } = updated;

  const [dayExpenses, saleSnap, paySnap] = await Promise.all([
    listExpensesByDate(newDate),
    getDoc(doc(db, 'dailySales', newDate)),
    getDocs(query(collection(db, 'partyPayments'), where('date', '==', newDate))),
  ]);
  const mergedDay = dayExpenses.filter((e) => e.id !== existing.id).concat(updated);
  const summary = computeDaySummary(
    newDate,
    mergedDay,
    saleSnap.exists() ? { id: saleSnap.id, ...saleSnap.data() } : null,
    paySnap.docs.map((d) => ({ id: d.id, ...d.data() }))
  );

  const batch = writeBatch(db);
  batch.set(doc(db, 'expenses', existing.id), payload);
  batch.set(doc(db, 'dailySummaries', newDate), summary);
  addAuditToBatch(batch, 'expenses', existing.id, 'UPDATE', existing, payload);
  await batch.commit();

  if (newDate !== existing.date) {
    const { rebuildDaySummary } = await import('../services/summary.js');
    await rebuildDaySummary(existing.date);
  }
  return updated;
}

export async function softDeleteExpense(existing) {
  const now = Date.now();
  const [dayExpenses, saleSnap, paySnap] = await Promise.all([
    listExpensesByDate(existing.date),
    getDoc(doc(db, 'dailySales', existing.date)),
    getDocs(query(collection(db, 'partyPayments'), where('date', '==', existing.date))),
  ]);
  const remaining = dayExpenses.filter((e) => e.id !== existing.id);
  const summary = computeDaySummary(
    existing.date,
    remaining,
    saleSnap.exists() ? { id: saleSnap.id, ...saleSnap.data() } : null,
    paySnap.docs.map((d) => ({ id: d.id, ...d.data() }))
  );

  const batch = writeBatch(db);
  batch.update(doc(db, 'expenses', existing.id), { deletedAt: now, updatedAt: now });
  batch.set(doc(db, 'dailySummaries', existing.date), summary);
  addAuditToBatch(batch, 'expenses', existing.id, 'DELETE', existing, { deletedAt: now });
  await batch.commit();
}
