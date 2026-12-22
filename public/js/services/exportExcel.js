/**
 * Excel / CSV export for a month (using local SheetJS xlsx.full.min.js).
 */
import { formatMonthLabel } from '../utils/dates.js';
import { shareOrDownloadFile } from './backup.js';

function paiseToRupeesNum(p) {
  return Number(((Number(p) || 0) / 100).toFixed(2));
}

export async function exportMonthExcel({ monthKey, report, partyBalances, raw }, { share = false } = {}) {
  const XLSX = window.XLSX;
  if (!XLSX) throw new Error('Excel library not loaded');

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summaryRows = [
    { Field: 'Restaurant', Value: 'New Sitara Restaurant & Caterers' },
    { Field: 'Month', Value: formatMonthLabel(monthKey) },
    { Field: 'Total Sales (₹)', Value: paiseToRupeesNum(report.totalSales) },
    { Field: 'Daily Purchases Paid (₹)', Value: paiseToRupeesNum(report.dailyPurchases) },
    { Field: 'Salary Paid (₹)', Value: paiseToRupeesNum(report.salaryPaid) },
    { Field: 'Fixed Costs Paid (₹)', Value: paiseToRupeesNum(report.fixedPaid) },
    { Field: 'Total Expenses (₹)', Value: paiseToRupeesNum(report.totalExpenses) },
    { Field: 'Profit (₹)', Value: paiseToRupeesNum(report.profit) },
    { Field: 'Profit Margin %', Value: report.profitMarginPct !== null ? Number(report.profitMarginPct.toFixed(1)) : '—' },
    { Field: 'Pending to Pay (₹)', Value: paiseToRupeesNum(partyBalances.totalPendingToPay) },
    { Field: 'Pending to Receive (₹)', Value: paiseToRupeesNum(partyBalances.totalPendingToReceive) },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Summary');

  // Sheet 2: Sales
  const salesRows = (raw?.dailySales || []).map((s) => ({
    Date: s.id,
    Cash: paiseToRupeesNum(s.cash),
    UPI: paiseToRupeesNum(s.upi),
    Card: paiseToRupeesNum(s.card),
    TotalSale: paiseToRupeesNum(s.totalSale),
    CashCounted: s.cashCounted != null ? paiseToRupeesNum(s.cashCounted) : '',
    Note: s.note || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesRows.length ? salesRows : [{ Info: 'No sales' }]), 'Daily Sales');

  // Sheet 3: Expenses
  const expRows = (raw?.expenses || []).map((e) => ({
    Date: e.date,
    Item: e.itemName,
    Qty: e.quantity ?? '',
    Unit: e.unit || '',
    Status: e.paymentStatus,
    Amount: paiseToRupeesNum(e.amount),
    PaidAtEntry: paiseToRupeesNum(e.paidAtEntry),
    Note: e.note || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows.length ? expRows : [{ Info: 'No expenses' }]), 'Expenses');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = `New-Sitara-Report-${monthKey}.xlsx`;
  if (share) {
    return shareOrDownloadFile(blob, filename, `New Sitara Excel ${formatMonthLabel(monthKey)}`);
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
