/**
 * Responsive data table: renders <table> on desktop and stacked cards on mobile (<768px).
 */
import { el } from '../utils/dom.js';
import { createEmptyState } from './filigree.js';

/**
 * @param {Array<{key:string, label:string, align?:'left'|'right', render?:(row)=>Node|string}>} columns
 * @param {Array<object>} rows
 * @param {object} opts
 */
export function createDataTable(columns, rows, { emptyTitle = 'No entries yet', emptySubtitle = '' } = {}) {
  if (!rows || rows.length === 0) {
    return createEmptyState(emptyTitle, emptySubtitle);
  }

  const thead = el(
    'thead',
    {},
    el(
      'tr',
      {},
      columns.map((c) =>
        el('th', { className: c.align === 'right' ? 'num' : '', style: c.align === 'right' ? 'text-align:right;' : '' }, c.label)
      )
    )
  );

  const tbody = el(
    'tbody',
    {},
    rows.map((row) =>
      el(
        'tr',
        {},
        columns.map((c) => {
          const content = c.render ? c.render(row) : (row[c.key] ?? '—');
          return el(
            'td',
            {
              className: c.align === 'right' ? 'num' : '',
              style: c.align === 'right' ? 'text-align:right;' : '',
            },
            content
          );
        })
      )
    )
  );

  const desktopTable = el('div', { className: 'table-wrap data-table-desktop' }, [
    el('table', { className: 'data-table' }, [thead, tbody]),
  ]);

  const mobileCards = el(
    'div',
    { className: 'mobile-cards' },
    rows.map((row) =>
      el(
        'div',
        { className: 'mobile-row-card' },
        columns.map((c) => {
          const content = c.render ? c.render(row) : (row[c.key] ?? '—');
          return el(
            'div',
            { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;' },
            [
              el('span', { className: 'text-muted', style: 'font-size:0.8rem;' }, c.label),
              el('span', { className: c.align === 'right' ? 'num' : '' }, content),
            ]
          );
        })
      )
    )
  );

  return el('div', {}, [desktopTable, mobileCards]);
}
