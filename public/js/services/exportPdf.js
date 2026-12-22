/**
 * White-paper PDF export with New Sitara logo header (using local jsPDF + AutoTable).
 */
import { formatMonthLabel, formatDateDisplay } from '../utils/dates.js';
import { formatRupees, formatPercent } from '../utils/money.js';
import { shareOrDownloadFile } from './backup.js';

export async function exportMonthPdf({ monthKey, report, partyBalances, raw }, { share = false } = {}) {
  const jsPDF = window.jspdf?.jsPDF;
  if (!jsPDF) throw new Error('PDF library not loaded');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();

  // White paper header with gold-bronze line and New Sitara title
  doc.setDrawColor(140, 98, 28);
  doc.setLineWidth(1.5);
  doc.line(40, 26, pageW - 40, 26);

  doc.setFont('times', 'italic');
  doc.setFontSize(22);
  doc.setTextColor(108, 73, 18);
  doc.text('New Sitara', pageW / 2, 48, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text('RESTAURANT & CATERERS', pageW / 2, 62, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(26, 23, 20);
  doc.text(`Monthly Report — ${formatMonthLabel(monthKey)}`, 40, 90);
  doc.line(40, 98, pageW - 40, 98);

  // Summary table
  doc.autoTable({
    startY: 110,
    head: [['Metric', 'Amount / Value']],
    body: [
      ['Total Sales (Cash + UPI + Card + Customer Udhaar Collected)', formatRupees(report.totalSales)],
      ['Daily Purchases Paid (At Entry + Supplier Udhaar Paid)', formatRupees(report.dailyPurchases)],
      ['Salary Paid', formatRupees(report.salaryPaid)],
      ['Fixed Costs Paid', formatRupees(report.fixedPaid)],
      ['Total Expenses', formatRupees(report.totalExpenses)],
      ['Net Profit / Loss', formatRupees(report.profit, { showSign: true })],
      ['Profit Margin %', formatPercent(report.profitMarginPct)],
      ['Expense %', formatPercent(report.expensePct)],
      ['Pending to Pay (Suppliers at Month End)', formatRupees(partyBalances.totalPendingToPay)],
      ['Pending to Receive (Customers at Month End)', formatRupees(partyBalances.totalPendingToReceive)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [43, 39, 34], textColor: [246, 226, 160] },
    styles: { fontSize: 9.5, textColor: [26, 23, 20] },
  });

  // Category breakdown
  if (report.categoryBreakdown.length > 0) {
    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 18,
      head: [['Expense Category', 'Amount', '% of Expenses']],
      body: report.categoryBreakdown.map((c) => [c.name, formatRupees(c.amount), formatPercent(c.pct)]),
      theme: 'striped',
      headStyles: { fillColor: [108, 80, 44], textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
    });
  }

  // Top 10 items
  if (report.topItems.length > 0) {
    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 18,
      head: [['Top Items by Spend', 'Amount', '%']],
      body: report.topItems.map((it, idx) => [`${idx + 1}. ${it.itemName}`, formatRupees(it.amount), formatPercent(it.pct)]),
      theme: 'striped',
      headStyles: { fillColor: [43, 39, 34], textColor: [246, 226, 160] },
      styles: { fontSize: 9 },
    });
  }

  // Daily expenses list (condensed)
  if (raw?.expenses?.length > 0) {
    doc.autoTable({
      startY: doc.lastAutoTable.finalY + 18,
      head: [['Date', 'Item', 'Status', 'Total', 'Paid']],
      body: raw.expenses.map((e) => [
        formatDateDisplay(e.date),
        e.itemName,
        e.paymentStatus,
        formatRupees(e.amount),
        formatRupees(e.paidAtEntry),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [43, 39, 34], textColor: [246, 226, 160] },
      styles: { fontSize: 8.5 },
    });
  }

  const blob = doc.output('blob');
  const filename = `New-Sitara-Report-${monthKey}.pdf`;
  if (share) {
    return shareOrDownloadFile(blob, filename, `New Sitara Report ${formatMonthLabel(monthKey)}`);
  }
  doc.save(filename);
  return 'downloaded';
}
