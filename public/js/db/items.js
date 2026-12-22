/**
 * Items CRUD, alias search, and merge-items tool.
 */
import {
  collection,
  doc,
  getDocs,
  writeBatch,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { addAuditToBatch } from './audit.js';

export async function listItems({ includeInactive = false, includeDeleted = false } = {}) {
  const snap = await getDocs(collection(db, 'items'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((i) => (includeDeleted ? true : !i.deletedAt))
    .filter((i) => (includeInactive ? true : i.isActive !== false))
    .sort((a, b) => (b.usageCount || 0) - (a.usageCount || 0) || a.name.localeCompare(b.name));
}

export function matchItems(items, term) {
  const q = String(term || '').trim().toLowerCase();
  if (!q) return items;
  return items.filter((it) => {
    if (it.name.toLowerCase().includes(q)) return true;
    const aliases = Array.isArray(it.aliases) ? it.aliases : [];
    return aliases.some((a) => String(a).toLowerCase().includes(q));
  });
}

export async function saveItem(data, existing = null) {
  const now = Date.now();
  const batch = writeBatch(db);
  const ref = existing ? doc(db, 'items', existing.id) : doc(collection(db, 'items'));
  const aliases = Array.isArray(data.aliases)
    ? data.aliases.map((s) => s.trim()).filter(Boolean)
    : String(data.aliases || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const payload = {
    name: data.name.trim(),
    categoryId: data.categoryId,
    defaultUnit: (data.defaultUnit || '').trim(),
    aliases,
    isActive: data.isActive !== false,
    usageCount: Number(existing?.usageCount ?? data.usageCount ?? 0),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: existing?.deletedAt || null,
  };
  batch.set(ref, payload);
  addAuditToBatch(batch, 'items', ref.id, existing ? 'UPDATE' : 'CREATE', existing, payload);
  await batch.commit();
  return { id: ref.id, ...payload };
}

export async function softDeleteItem(item) {
  const now = Date.now();
  const batch = writeBatch(db);
  batch.update(doc(db, 'items', item.id), { deletedAt: now, updatedAt: now });
  addAuditToBatch(batch, 'items', item.id, 'DELETE', item, { deletedAt: now });
  await batch.commit();
}

/**
 * Merge duplicate sourceItem into targetItem:
 * moves aliases, adds usageCount, updates open-month expenses referencing sourceItem, and soft-deletes sourceItem.
 */
export async function mergeItems(sourceItem, targetItem) {
  const now = Date.now();
  const batch = writeBatch(db);
  const mergedAliases = Array.from(
    new Set([
      ...(targetItem.aliases || []),
      sourceItem.name,
      ...(sourceItem.aliases || []),
    ].filter((a) => a && a.toLowerCase() !== targetItem.name.toLowerCase()))
  );

  batch.update(doc(db, 'items', targetItem.id), {
    aliases: mergedAliases,
    usageCount: (targetItem.usageCount || 0) + (sourceItem.usageCount || 0),
    updatedAt: now,
  });
  batch.update(doc(db, 'items', sourceItem.id), {
    deletedAt: now,
    isActive: false,
    updatedAt: now,
  });

  // Re-point existing expenses in open months if any
  const expSnap = await getDocs(query(collection(db, 'expenses'), where('itemId', '==', sourceItem.id)));
  for (const d of expSnap.docs) {
    batch.update(d.ref, {
      itemId: targetItem.id,
      itemName: targetItem.name,
      categoryId: targetItem.categoryId,
      updatedAt: now,
    });
  }

  addAuditToBatch(batch, 'items', targetItem.id, 'MERGE', { sourceId: sourceItem.id }, { targetId: targetItem.id, mergedAliases });
  await batch.commit();
}
