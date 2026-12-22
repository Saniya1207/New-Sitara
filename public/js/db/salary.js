/**
 * Salary entries CRUD (SALARY, ADVANCE, BONUS, DEDUCTION).
 */
import {
  collection,
  doc,
  getDocs,
  query,
  where,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { addAuditToBatch } from './audit.js';

export async function listSalaryEntries({ monthKey = null, includeDeleted = false } = {}) {
  let q = collection(db, 'salaryEntries');
  if (monthKey) q = query(q, where('monthKey', '==', monthKey));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((s) => (includeDeleted ? true : !s.deletedAt))
    .sort((a, b) => (b.paidOn || '').localeCompare(a.paidOn || ''));
}

export async function saveSalaryEntry(data, existing = null) {
  const amt = Math.trunc(Number(data.amount) || 0);
  if (amt <= 0) throw new Error('Amount must be greater than 0');
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = existing ? doc(db, 'salaryEntries', existing.id) : doc(collection(db, 'salaryEntries'));
  const payload = {
    staffId: data.staffId,
    monthKey: data.monthKey,
    type: data.type || 'SALARY',
    amount: amt,
    paidOn: data.paidOn,
    note: (data.note || '').trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: existing?.deletedAt || null,
  };
  batch.set(ref, payload);
  addAuditToBatch(batch, 'salaryEntries', ref.id, existing ? 'UPDATE' : 'CREATE', existing, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function softDeleteSalaryEntry(entry) {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'salaryEntries', entry.id), { deletedAt: now, updatedAt: now });
  addAuditToBatch(batch, 'salaryEntries', entry.id, 'DELETE', entry, { deletedAt: now });
  await batch.commit();
}
