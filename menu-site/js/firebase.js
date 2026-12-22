/**
 * Lightweight Firestore REST client for public read-only menu/main access.
 * Does NOT load Firebase Auth or the full Firebase SDK.
 */
import { CONFIG } from './config.js';

const FIRESTORE_DOC_URL = `https://firestore.googleapis.com/v1/projects/${CONFIG.FIRESTORE_PROJECT_ID}/databases/(default)/documents/${CONFIG.FIRESTORE_MENU_DOC}`;

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return val.stringValue;
  if ('timestampValue' in val) return Date.parse(val.timestampValue) || val.timestampValue;
  if ('arrayValue' in val) {
    const arr = val.arrayValue?.values || [];
    return arr.map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

/**
 * Fetch the public menu/main document from Firestore REST API.
 * Returns normalized plain JS object or throws on network/HTTP error.
 */
export async function fetchMenuFromFirestore() {
  const res = await fetch(FIRESTORE_DOC_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Firestore HTTP ${res.status}`);
  }
  const doc = await res.json();
  if (!doc || !doc.fields) {
    throw new Error('Firestore document has no fields');
  }
  const parsed = {};
  for (const [key, value] of Object.entries(doc.fields)) {
    parsed[key] = decodeFirestoreValue(value);
  }
  return parsed;
}
