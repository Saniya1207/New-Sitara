/**
 * Categories CRUD (soft delete, audited).
 */
import {
  collection,
  doc,
  getDocs,
  writeBatch,
  query,
  orderBy,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { addAuditToBatch } from './audit.js';

export async function listCategories({ includeInactive = false, includeDeleted = false } = {}) {
  const q = query(collection(db, 'categories'), orderBy('sortOrder', 'asc'));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((c) => (includeDeleted ? true : !c.deletedAt))
    .filter((c) => (includeInactive ? true : c.isActive !== false));
}

export async function saveCategory(data, existing = null) {
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = existing ? doc(db, 'categories', existing.id) : doc(collection(db, 'categories'));
  const payload = {
    name: data.name.trim(),
    kind: data.kind || 'EXPENSE',
    sortOrder: Number(data.sortOrder ?? 99),
    isActive: data.isActive !== false,
    updatedAt: now,
    createdAt: existing?.createdAt || now,
    deletedAt: existing?.deletedAt || null,
  };
  batch.set(ref, payload);
  addAuditToBatch(batch, 'categories', ref.id, existing ? 'UPDATE' : 'CREATE', existing, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function softDeleteCategory(cat) {
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = doc(db, 'categories', cat.id);
  batch.update(ref, { deletedAt: now, updatedAt: now });
  addAuditToBatch(batch, 'categories', cat.id, 'DELETE', cat, { deletedAt: now });
  await batch.commit();
}
