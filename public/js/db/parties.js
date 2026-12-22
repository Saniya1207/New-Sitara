/**
 * Parties CRUD (Suppliers & Customers).
 */
import {
  collection,
  doc,
  getDocs,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { addAuditToBatch } from './audit.js';

export async function listParties({ type = null, includeDeleted = false } = {}) {
  const snap = await getDocs(collection(db, 'parties'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((p) => (includeDeleted ? true : !p.deletedAt))
    .filter((p) => {
      if (!type) return true;
      return p.type === type || p.type === 'BOTH';
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveParty(data, existing = null) {
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = existing ? doc(db, 'parties', existing.id) : doc(collection(db, 'parties'));
  const payload = {
    name: data.name.trim(),
    phone: (data.phone || '').trim(),
    type: data.type || 'SUPPLIER',
    openingBalance: Math.trunc(Number(data.openingBalance) || 0),
    notes: (data.notes || '').trim(),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: existing?.deletedAt || null,
  };
  batch.set(ref, payload);
  addAuditToBatch(batch, 'parties', ref.id, existing ? 'UPDATE' : 'CREATE', existing, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function softDeleteParty(party) {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'parties', party.id), { deletedAt: now, updatedAt: now });
  addAuditToBatch(batch, 'parties', party.id, 'DELETE', party, { deletedAt: now });
  await batch.commit();
}
