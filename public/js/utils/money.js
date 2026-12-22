/**
 * Money utilities — all amounts stored as integer paise, displayed in en-IN ₹.
 * Never use floating point for money arithmetic.
 */

const enInFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/**
 * Parse a rupee string or number (e.g., "1,250.50" or "748318") into integer paise.
 * Returns NaN if invalid.
 */
export function parseRupeesToPaise(input) {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return NaN;
    return Math.round(input * 100);
  }
  const cleaned = String(input ?? '').replace(/[₹,\s]/g, '').trim();
  if (!cleaned) return 0;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return NaN;
  const neg = cleaned.startsWith('-');
  const unsigned = neg ? cleaned.slice(1) : cleaned;
  const [rupeesPart, paisePart = ''] = unsigned.split('.');
  const paise = Number(rupeesPart) * 100 + Number(paisePart.padEnd(2, '0'));
  return neg ? -paise : paise;
}

/**
 * Convert integer paise to a plain decimal rupee string for input fields (e.g., 125050 -> "1250.50", 125000 -> "1250").
 */
export function paiseToInputValue(paise) {
  const p = Math.trunc(Number(paise) || 0);
  const abs = Math.abs(p);
  const r = Math.floor(abs / 100);
  const rem = abs % 100;
  const sign = p < 0 ? '-' : '';
  if (rem === 0) return `${sign}${r}`;
  return `${sign}${r}.${String(rem).padStart(2, '0')}`;
}

/**
 * Format integer paise in Indian numbering with ₹ symbol (e.g. 74831800 -> "₹7,48,318").
 */
export function formatRupees(paise, { showSign = false } = {}) {
  const p = Math.trunc(Number(paise) || 0);
  const neg = p < 0;
  const abs = Math.abs(p);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  let formatted = enInFormatter.format(rupees);
  if (rem > 0) {
    formatted += `.${String(rem).padStart(2, '0')}`;
  }
  if (neg) return `-₹${formatted}`;
  if (showSign && p > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

/**
 * Format percentage with 1 decimal place, guarding against null/NaN/Infinity.
 */
export function formatPercent(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(1)}%`;
}
