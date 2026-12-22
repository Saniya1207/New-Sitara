/**
 * Toast notification helper.
 */
import { el } from '../utils/dom.js';

let stackEl = null;

function ensureStack() {
  if (!stackEl || !document.body.contains(stackEl)) {
    stackEl = el('div', { className: 'toast-stack', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(stackEl);
  }
  return stackEl;
}

export function showToast(message, type = 'info', durationMs = 3600) {
  const stack = ensureStack();
  const toast = el('div', { className: `toast ${type}` }, message);
  stack.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, durationMs);
}

/**
 * Friendly error wrapper for Firestore/async actions.
 */
export function handleError(err, fallbackMsg = 'Something went wrong. Please try again.') {
  console.error(err);
  const code = err?.code || '';
  if (code === 'permission-denied') {
    showToast('Action blocked by security rules (month may be locked or invalid amount).', 'error', 5000);
    return;
  }
  showToast(err?.message || fallbackMsg, 'error', 4500);
}
