/**
 * Summary stat card (Sales, Expenses, Profit, Expense % / Profit Margin %).
 * Profit/loss always carry + or - signs, not colour alone.
 */
import { el } from '../utils/dom.js';

export function createStatCard({
  label,
  valueText,
  deltaText = '',
  deltaPositive = null,
  tone = 'gold', // 'gold' | 'good' | 'bad'
  icon = '',
} = {}) {
  const valClass =
    tone === 'good'
      ? 'stat-value is-good'
      : tone === 'bad'
        ? 'stat-value is-bad'
        : 'stat-value';

  const children = [
    el('div', { className: 'stat-label' }, [
      el('span', {}, label),
      icon ? el('span', { 'aria-hidden': 'true' }, icon) : null,
    ]),
    el('div', { className: valClass }, valueText),
  ];

  if (deltaText) {
    const dCls =
      deltaPositive === true
        ? 'stat-delta text-good'
        : deltaPositive === false
          ? 'stat-delta text-bad'
          : 'stat-delta text-muted';
    children.push(el('div', { className: dCls }, deltaText));
  }

  return el('div', { className: 'card stat-card' }, children);
}
