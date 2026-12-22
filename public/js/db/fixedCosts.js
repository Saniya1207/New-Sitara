/**
 * Fixed cost types & monthly fixed costs CRUD.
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

export async function listFixedCostTypes({ includeDeleted = false } = {}) {
  const snap = await getDocs(collection(db, 'fixedCostTypes'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((t) => (includeDeleted ? true : !t.deletedAt))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveFixedCostType(data, existing = null) {
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = existing ? doc(db, 'fixedCostTypes', existing.id) : doc(collection(db, 'fixedCostTypes'));
  const payload = {
    name: data.name.trim(),
    defaultAmount: Math.trunc(Number(data.defaultAmount) || 0),
    isRecurring: Boolean(data.isRecurring),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: existing?.deletedAt || null,
  };
  batch.set(ref, payload);
  addAuditToBatch(batch, 'fixedCostTypes', ref.id, existing ? 'UPDATE' : 'CREATE', existing, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function listFixedCosts({ monthKey = null, includeDeleted = false } = {}) {
  let q = collection(db, 'fixedCosts');
  if (monthKey) q = query(q, where('monthKey', '==', monthKey));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((f) => (includeDeleted ? true : !f.deletedAt))
    .sort((a, b) => (a.paidOn || '').localeCompare(b.paidOn || ''));
}

export async function saveFixedCost(data, existing = null) {
  const amt = Math.trunc(Number(data.amount) || 0);
  if (amt < 0) throw new Error('Amount cannot be negative');
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = existing ? doc(db, 'fixedCosts', existing.id) : doc(collection(db, 'fixedCosts'));
  const payload = {
    monthKey: data.monthKey,
    typeId: data.typeId,
    amount: amt,
    paidOn: data.status === 'PAID' ? (data.paidOn || '') : '',
    status: data.status || 'PAID',
    note: (data.note || '').trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: existing?.deletedAt || null,
  };
  batch.set(ref, payload);
  addAuditToBatch(batch, 'fixedCosts', ref.id, existing ? 'UPDATE' : 'CREATE', existing, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function softDeleteFixedCost(cost) {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'fixedCosts', cost.id), { deletedAt: now, updatedAt: now });
  addAuditToBatch(batch, 'fixedCosts', cost.id, 'DELETE', cost, { deletedAt: now });
  await batch.commit();
}
