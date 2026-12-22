/**
 * IST (Asia/Kolkata, UTC+05:30) date utilities.
 * Dates are stored as YYYY-MM-DD, monthKey as YYYY-MM.
 */

const IST_OFFSET_MS = 330 * 60 * 1000;

function nowInISTDateObj(baseDate = new Date()) {
  return new Date(baseDate.getTime() + IST_OFFSET_MS);
}

export function todayIST() {
  return nowInISTDateObj().toISOString().slice(0, 10);
}

export function currentMonthIST() {
  return todayIST().slice(0, 7);
}

export function toMonthKey(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return currentMonthIST();
  return dateStr.slice(0, 7);
}

export function addDays(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d + deltaDays);
  return new Date(utc).toISOString().slice(0, 10);
}

export function yesterdayIST(dateStr = todayIST()) {
  return addDays(dateStr, -1);
}

export function sameWeekdayLastWeekIST(dateStr = todayIST()) {
  return addDays(dateStr, -7);
}

export function prevMonthKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
}

export function nextMonthKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m, 1));
  return d.toISOString().slice(0, 7);
}

/**
 * List every YYYY-MM from startMonth to endMonth inclusive, newest first.
 */
export function listMonthsDesc(startMonth, endMonth = currentMonthIST()) {
  const start = startMonth && /^\d{4}-\d{2}$/.test(startMonth) ? startMonth : endMonth;
  const out = [];
  let cur = endMonth;
  let guard = 0;
  while (cur >= start && guard < 240) {
    out.push(cur);
    cur = prevMonthKey(cur);
    guard++;
  }
  if (out.length === 0) out.push(endMonth);
  return out;
}

export function daysInMonth(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function listDatesInMonth(monthKey) {
  const total = daysInMonth(monthKey);
  const dates = [];
  for (let d = 1; d <= total; d++) {
    dates.push(`${monthKey}-${String(d).padStart(2, '0')}`);
  }
  return dates;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatMonthLabel(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '';
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export function formatMonthShort(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey || '';
  const [, m] = monthKey.split('-').map(Number);
  return MONTH_SHORT[m - 1];
}

export function formatDateDisplay(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTH_SHORT[m - 1]} ${y}`;
}

export function formatDateTimeDisplay(isoOrMs) {
  if (!isoOrMs) return 'Never';
  const dt = typeof isoOrMs === 'number' ? new Date(isoOrMs) : new Date(isoOrMs);
  if (Number.isNaN(dt.getTime())) return '—';
  const ist = nowInISTDateObj(dt);
  const y = ist.getUTCFullYear();
  const m = MONTH_SHORT[ist.getUTCMonth()];
  const d = String(ist.getUTCDate()).padStart(2, '0');
  const hh = ist.getUTCHours();
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = String(hh % 12 || 12).padStart(2, '0');
  return `${d} ${m} ${y}, ${h12}:${mm} ${ampm}`;
}

export function daysBetween(olderDateStr, newerDateStr = todayIST()) {
  const [y1, m1, d1] = olderDateStr.split('-').map(Number);
  const [y2, m2, d2] = newerDateStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.floor((t2 - t1) / 86400000));
}

export function isBackupReminderDay(lastBackupAt) {
  const ist = nowInISTDateObj();
  const dow = ist.getUTCDay(); // 0 = Sunday
  const dom = ist.getUTCDate(); // 1 = 1st of month
  const isDueDay = dow === 0 || dom === 1;
  if (!isDueDay) return false;
  if (!lastBackupAt) return true;
  const lastMs = typeof lastBackupAt === 'number' ? lastBackupAt : Date.parse(lastBackupAt);
  if (Number.isNaN(lastMs)) return true;
  return (Date.now() - lastMs) > 7 * 86400000;
}
