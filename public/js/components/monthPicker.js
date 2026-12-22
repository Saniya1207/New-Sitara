/**
 * Month picker: lists every month from settings/app.firstEntryMonth to today.
 */
import { el } from '../utils/dom.js';
import { listMonthsDesc, formatMonthLabel, currentMonthIST } from '../utils/dates.js';
import { state } from '../state.js';

export function createMonthPicker({ value, onChange, id = 'monthPicker' } = {}) {
  const months = listMonthsDesc(state.settings?.firstEntryMonth || currentMonthIST(), currentMonthIST());
  const selected = value || state.selectedMonth || currentMonthIST();
  if (!months.includes(selected)) months.unshift(selected);

  const select = el(
    'select',
    {
      id,
      className: 'select',
      'aria-label': 'Select month',
      onChange: (e) => onChange && onChange(e.target.value),
    },
    months.map((m) =>
      el('option', { value: m, selected: m === selected }, formatMonthLabel(m))
    )
  );
  return select;
}
