/**
 * Sync status pill: Online / Offline / "N entries waiting to sync".
 */
import { el, clearEl } from '../utils/dom.js';
import { state, subscribe } from '../state.js';
import { LABELS } from '../utils/labels.js';

export function createSyncBadge() {
  const pill = el('div', { className: 'sync-pill', title: 'Sync status' });

  function render(s) {
    clearEl(pill);
    pill.classList.remove('offline', 'pending');
    const dot = el('span', { className: 'sync-dot' });
    let label = LABELS.sync.online;
    if (!s.online) {
      pill.classList.add('offline');
      label = s.pendingWritesCount > 0
        ? `${LABELS.sync.offline} (${s.pendingWritesCount} waiting)`
        : LABELS.sync.offline;
    } else if (s.pendingWritesCount > 0) {
      pill.classList.add('pending');
      label = LABELS.sync.waiting(s.pendingWritesCount);
    }
    pill.appendChild(dot);
    pill.appendChild(document.createTextNode(label));
  }

  render(state);
  subscribe(render);
  return pill;
}
