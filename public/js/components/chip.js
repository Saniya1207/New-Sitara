/**
 * Status chips: Paid, Udhaar, Partly paid, Pending, Active, Inactive.
 */
import { el } from '../utils/dom.js';
import { LABELS } from '../utils/labels.js';

export function createStatusChip(status) {
  const map = {
    PAID: { cls: 'chip-paid', text: LABELS.status.PAID },
    UNPAID: { cls: 'chip-udhaar', text: LABELS.status.UNPAID },
    PARTIAL: { cls: 'chip-partial', text: LABELS.status.PARTIAL },
    PENDING: { cls: 'chip-pending', text: LABELS.status.PENDING },
    ACTIVE: { cls: 'chip-active', text: LABELS.status.ACTIVE },
    INACTIVE: { cls: 'chip-muted', text: LABELS.status.INACTIVE },
  };
  const cfg = map[status] || { cls: 'chip-muted', text: status || '—' };
  return el('span', { className: `chip ${cfg.cls}` }, cfg.text);
}
