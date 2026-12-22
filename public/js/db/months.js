/**
 * Settings (settings/app) and Month Closures (monthClosures/{YYYY-MM}).
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { currentMonthIST } from '../utils/dates.js';

export async function getAppSettings() {
  const snap = await getDoc(doc(db, 'settings', 'app'));
  if (!snap.exists()) {
    return {
      restaurantName: 'New Sitara Restaurant & Caterers',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      firstEntryMonth: currentMonthIST(),
      lastBackupAt: null,
    };
  }
  return snap.data();
}

export async function saveAppSettings(patch) {
  const current = await getAppSettings();
  const next = {
    ...current,
    ...patch,
    updatedAt: Date.now(),
    createdAt: current.createdAt || Date.now(),
  };
  await setDoc(doc(db, 'settings', 'app'), next, { merge: true });
  return next;
}

export async function getMonthClosure(monthKey) {
  const snap = await getDoc(doc(db, 'monthClosures', monthKey));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function listMonthClosures() {
  const snap = await getDocs(collection(db, 'monthClosures'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
