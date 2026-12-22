/**
 * Firestore helper for the public customer menu document: menu/main.
 * Completely separate from khata collections.
 */
import { doc, getDoc, setDoc } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';

const MENU_DOC_REF = () => doc(db, 'menu', 'main');

export async function getMenuDoc() {
  const snap = await getDoc(MENU_DOC_REF());
  if (!snap.exists()) return null;
  return snap.data();
}

export async function saveMenuDoc(menuData) {
  const payload = {
    ...menuData,
    updatedAt: Date.now(),
  };
  await setDoc(MENU_DOC_REF(), payload);
  return payload;
}

export async function loadBundledMenuSeed() {
  const res = await fetch('./js/menu-seed.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load bundled menu-seed.json');
  return res.json();
}

export async function seedMenuIfMissing() {
  const existing = await getMenuDoc();
  if (existing && Array.isArray(existing.categories) && existing.categories.length > 0) {
    return { seeded: false, data: existing };
  }
  const seed = await loadBundledMenuSeed();
  const saved = await saveMenuDoc(seed);
  return { seeded: true, data: saved };
}
