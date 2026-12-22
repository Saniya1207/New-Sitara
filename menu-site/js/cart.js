/**
 * Customer Order List helper ("cart"):
 * Persisted in localStorage under ns_cart_v1.
 * Disabled gracefully when CONFIG.ORDER_LIST is false.
 */
import { CONFIG } from './config.js';

const CART_KEY = 'ns_cart_v1';
const listeners = new Set();

function makeKey(itemId, size) {
  return `${itemId}::${size || 'std'}`;
}

function readCart() {
  if (!CONFIG.ORDER_LIST) return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCart(items) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
  notify();
}

function notify() {
  const snapshot = getItems();
  const totalCount = count();
  const totalAmount = subtotal();
  for (const cb of listeners) {
    try {
      cb({ items: snapshot, count: totalCount, subtotal: totalAmount });
    } catch {
      // Isolate listener errors
    }
  }
}

export function getItems() {
  return readCart();
}

export function add(item, qtyDelta = 1) {
  if (!CONFIG.ORDER_LIST || !item || !item.itemId) return;
  const items = readCart();
  const key = makeKey(item.itemId, item.size);
  const idx = items.findIndex((x) => makeKey(x.itemId, x.size) === key);

  if (idx >= 0) {
    items[idx].qty = Math.max(1, (items[idx].qty || 0) + qtyDelta);
  } else {
    items.push({
      itemId: item.itemId,
      name: item.name || '',
      size: item.size || null,
      price: Number(item.price) || 0,
      qty: Math.max(1, qtyDelta),
      type: item.type || 'veg',
      photoUrl: item.photoUrl || '',
    });
  }
  writeCart(items);
}

export function remove(itemId, size = null) {
  if (!CONFIG.ORDER_LIST) return;
  const key = makeKey(itemId, size);
  const items = readCart().filter((x) => makeKey(x.itemId, x.size) !== key);
  writeCart(items);
}

export function setQty(itemId, size = null, qty = 1) {
  if (!CONFIG.ORDER_LIST) return;
  const nextQty = Number(qty) || 0;
  if (nextQty <= 0) {
    remove(itemId, size);
    return;
  }
  const key = makeKey(itemId, size);
  const items = readCart();
  const idx = items.findIndex((x) => makeKey(x.itemId, x.size) === key);
  if (idx >= 0) {
    items[idx].qty = nextQty;
    writeCart(items);
  }
}

export function clear() {
  if (!CONFIG.ORDER_LIST) return;
  writeCart([]);
}

export function count() {
  return readCart().reduce((sum, x) => sum + (Number(x.qty) || 0), 0);
}

export function subtotal() {
  return readCart().reduce((sum, x) => sum + (Number(x.price) || 0) * (Number(x.qty) || 0), 0);
}

export function subscribe(cb) {
  if (typeof cb !== 'function') return () => {};
  listeners.add(cb);
  cb({ items: getItems(), count: count(), subtotal: subtotal() });
  return () => listeners.delete(cb);
}

window.addEventListener('storage', (e) => {
  if (e.key === CART_KEY) notify();
});
