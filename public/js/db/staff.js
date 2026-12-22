/**
 * Staff CRUD (no photos; initials circles used in UI).
 */
import {
  collection,
  doc,
  getDocs,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { addAuditToBatch } from './audit.js';

export async function listStaff({ includeInactive = false, includeDeleted = false } = {}) {
  const snap = await getDocs(collection(db, 'staff'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((s) => (includeDeleted ? true : !s.deletedAt))
    .filter((s) => (includeInactive ? true : s.isActive !== false))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveStaffMember(data, existing = null) {
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = existing ? doc(db, 'staff', existing.id) : doc(collection(db, 'staff'));
  const payload = {
    name: data.name.trim(),
    role: (data.role || '').trim(),
    phone: (data.phone || '').trim(),
    monthlySalary: Math.trunc(Number(data.monthlySalary) || 0),
    joinedOn: data.joinedOn || '',
    leftOn: data.leftOn || '',
    isActive: data.isActive !== false,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: existing?.deletedAt || null,
  };
  batch.set(ref, payload);
  addAuditToBatch(batch, 'staff', ref.id, existing ? 'UPDATE' : 'CREATE', existing, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function softDeleteStaffMember(member) {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'staff', member.id), { deletedAt: now, updatedAt: now });
  addAuditToBatch(batch, 'staff', member.id, 'DELETE', member, { deletedAt: now });
  await batch.commit();
}
