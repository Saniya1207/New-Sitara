/**
 * Lightweight reactive store for shared app state.
 */
import { currentMonthIST, todayIST } from './utils/dates.js';

const listeners = new Set();

export const state = {
  user: null,
  settings: {
    restaurantName: 'New Sitara Restaurant & Caterers',
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    firstEntryMonth: currentMonthIST(),
    lastBackupAt: null,
  },
  selectedMonth: currentMonthIST(),
  selectedDate: todayIST(),
  online: typeof navigator !== 'undefined' ? navigator.onLine : true,
  pendingWritesCount: 0,
  swWaiting: null,
  searchQuery: '',
  inactivityMinutes: 0,
};

export function setState(patch) {
  Object.assign(state, patch);
  for (const fn of listeners) {
    try { fn(state); } catch (err) { console.error('State listener error:', err); }
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
