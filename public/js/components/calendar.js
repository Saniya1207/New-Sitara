/**
 * Month calendar component for Day Detail screen.
 */
import { el } from '../utils/dom.js';
import { daysInMonth, todayIST } from '../utils/dates.js';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function createMonthCalendar({
  monthKey,
  selectedDate,
  summaryByDate = {},
  onSelectDate,
}) {
  const [y, m] = monthKey.split('-').map(Number);
  const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const totalDays = daysInMonth(monthKey);
  const today = todayIST();

  const cells = [];
  for (const wd of WEEKDAYS) {
    cells.push(el('div', { className: 'calendar-head' }, wd));
  }
  for (let i = 0; i < firstDow; i++) {
    cells.push(el('div', { 'aria-hidden': 'true' }));
  }
  for (let d = 1; d <= totalDays; d++) {
    const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
    const sum = summaryByDate[dateStr];
    const hasData = sum && (sum.salesReceived > 0 || sum.expensesPaid > 0);
    const isPastOrToday = dateStr <= today;
    let statusClass = '';
    if (hasData) statusClass = ' has-data';
    else if (isPastOrToday) statusClass = ' missing';

    cells.push(
      el(
        'button',
        {
          type: 'button',
          className: `calendar-day${dateStr === selectedDate ? ' active' : ''}${statusClass}`,
          onClick: () => onSelectDate && onSelectDate(dateStr),
          'aria-label': dateStr,
        },
        String(d)
      )
    );
  }

  return el('div', { className: 'calendar-grid' }, cells);
}
