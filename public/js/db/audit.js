/**
 * Audit log (append-only collection).
 */
import {
  collection,
  doc,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';

export function buildAuditPayload(entity, entityId, action, oldValue = null, newValue = null) {
  return {
    entity,
    entityId: String(entityId || ''),
    action,
    oldValue,
    newValue,
    at: Date.now(),
  };
}

export function addAuditToBatch(batch, entity, entityId, action, oldValue = null, newValue = null) {
  const ref = doc(collection(db, 'auditLog'));
  batch.set(ref, buildAuditPayload(entity, entityId, action, oldValue, newValue));
  return ref.id;
}

export async function logAudit(entity, entityId, action, oldValue = null, newValue = null) {
  await addDoc(collection(db, 'auditLog'), buildAuditPayload(entity, entityId, action, oldValue, newValue));
}

export async function listAuditLog(maxRows = 200) {
  const q = query(collection(db, 'auditLog'), orderBy('at', 'desc'), limit(maxRows));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
