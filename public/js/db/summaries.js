/**
 * dailySummaries collection reads & writes.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';

export async function getDailySummary(dateStr) {
  const snap = await getDoc(doc(db, 'dailySummaries', dateStr));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listMonthSummaries(monthKey) {
  const q = query(
    collection(db, 'dailySummaries'),
    where('monthKey', '==', monthKey)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((d) => !d.deletedAt)
    .sort((a, b) => a.id.localeCompare(b.id));
}
