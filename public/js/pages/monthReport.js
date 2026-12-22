/**
 * Screen 6: Month Report (FR-25, FR-27, FR-30).
 * Sales first, Expenses second, Close Month, pending at month end, comparison with prev month,
 * best/worst sales day, avg daily sale, category breakdown, top 10 items, Export PDF & Excel.
 */
import { el, clearEl } from '../utils/dom.js';
import { currentMonthIST, prevMonthKey, formatMonthLabel, formatDateDisplay } from '../utils/dates.js';
import { formatRupees, formatPercent } from '../utils/money.js';
import { getMonthClosure } from '../db/months.js';
import { loadMonthReportData, closeMonth, reopenMonth } from '../services/monthClose.js';
import { computeMonthlyReport } from '../services/reports.js';
import { exportMonthPdf } from '../services/exportPdf.js';
import { exportMonthExcel } from '../services/exportExcel.js';
import { createMonthPicker } from '../components/monthPicker.js';
import { createStatCard } from '../components/statCard.js';
import { createDataTable } from '../components/dataTable.js';
import { renderExpenseDonutChart } from '../components/charts.js';
import { showToast, handleError } from '../components/toast.js';
import { state, setState } from '../state.js';

export async function renderMonthReport(root) {
  clearEl(root);
  let monthKey = state.selectedMonth || currentMonthIST();

  const headerControls = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;' });
  const bodyHost = el('div', { style: 'display:flex;flex-direction:column;gap:16px;' });
  let currentBundle = null;

  function openReopenModal() {
    const pwdInput = el('input', { type: 'password', className: 'input', placeholder: 'Enter admin password', required: true });
    const backdrop = el('div', { className: 'modal-backdrop' });
    const confirmBtn = el('button', { type: 'submit', className: 'btn btn-danger' }, 'Reopen Month');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          confirmBtn.disabled = true;
          try {
            await reopenMonth(monthKey, pwdInput.value);
            showToast(`${formatMonthLabel(monthKey)} reopened.`, 'success');
            backdrop.remove();
            await refresh();
          } catch (err) {
            handleError(err, 'Password incorrect or reopen failed');
          } finally {
            confirmBtn.disabled = false;
          }
        },
      },
      [
        el('h3', { className: 'card-title' }, `Reopen ${formatMonthLabel(monthKey)}?`),
        el('p', { className: 'text-muted', style: 'margin:0;font-size:0.86rem;' }, 'Re-enter your password to unlock this month. This action is logged.'),
        pwdInput,
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          confirmBtn,
        ]),
      ]
    );
    backdrop.appendChild(el('div', { className: 'modal-box', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
  }

  async function refresh() {
    setState({ selectedMonth: monthKey });
    clearEl(headerControls);
    clearEl(bodyHost);

    const picker = createMonthPicker({
      value: monthKey,
      onChange: (m) => {
        monthKey = m;
        refresh();
      },
    });
    const pdfBtn = el('button', { type: 'button', className: 'btn btn-sm btn-secondary' }, 'Export PDF');
    const excelBtn = el('button', { type: 'button', className: 'btn btn-sm btn-secondary' }, 'Export Excel');
    const lockBtn = el('button', { type: 'button', className: 'btn btn-sm btn-primary' }, 'Close Month');

    headerControls.appendChild(picker);
    headerControls.appendChild(pdfBtn);
    headerControls.appendChild(excelBtn);
    headerControls.appendChild(lockBtn);

    try {
      const [curData, prevData, closure] = await Promise.all([
        loadMonthReportData(monthKey),
        loadMonthReportData(prevMonthKey(monthKey)),
        getMonthClosure(monthKey),
      ]);

      const prevReport = prevData.report;
      const hasPrev = prevReport.totalSales > 0 || prevReport.totalExpenses > 0;
      const report = computeMonthlyReport({
        monthKey,
        ...curData.raw,
        prevReport: hasPrev ? prevReport : null,
      });
      currentBundle = { monthKey, report, partyBalances: curData.partyBalances, raw: curData.raw };

      const isLocked = closure?.locked === true;
      lockBtn.textContent = isLocked ? '🔒 Locked (Reopen)' : 'Close Month';
      lockBtn.className = isLocked ? 'btn btn-sm btn-danger' : 'btn btn-sm btn-primary';
      lockBtn.onclick = async () => {
        if (isLocked) {
          openReopenModal();
        } else {
          if (!confirm(`Close and lock ${formatMonthLabel(monthKey)}? Locked months cannot be edited.`)) return;
          lockBtn.disabled = true;
          try {
            await closeMonth(monthKey);
            showToast(`${formatMonthLabel(monthKey)} closed and locked.`, 'success');
            await refresh();
          } catch (err) {
            handleError(err, 'Could not close month');
            lockBtn.disabled = false;
          }
        }
      };

      pdfBtn.onclick = async () => {
        try {
          await exportMonthPdf(currentBundle, { share: false });
          showToast('PDF exported', 'success');
        } catch (err) {
          handleError(err, 'PDF export failed');
        }
      };
      excelBtn.onclick = async () => {
        try {
          await exportMonthExcel(currentBundle, { share: false });
          showToast('Excel exported', 'success');
        } catch (err) {
          handleError(err, 'Excel export failed');
        }
      };

      // Top 4 stat cards (Sales first, Expenses second)
      const statsGrid = el('div', { className: 'grid-4' }, [
        createStatCard({ label: 'Sales', valueText: formatRupees(report.totalSales), tone: 'gold' }),
        createStatCard({ label: 'Expenses', valueText: formatRupees(report.totalExpenses), tone: 'gold' }),
        createStatCard({
          label: 'Profit',
          valueText: formatRupees(report.profit, { showSign: true }),
          tone: report.profit >= 0 ? 'good' : 'bad',
        }),
        createStatCard({
          label: 'Profit Margin',
          valueText: formatPercent(report.profitMarginPct),
          deltaText: `Expense %: ${formatPercent(report.expensePct)}`,
          tone: 'gold',
        }),
      ]);
      bodyHost.appendChild(statsGrid);

      // Expense split + Month highlights + Pending at month end
      bodyHost.appendChild(
        el('div', { className: 'grid-3' }, [
          el('div', { className: 'card' }, [
            el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Expense Split'),
            el('div', { style: 'display:flex;flex-direction:column;gap:8px;font-size:0.92rem;' }, [
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Daily Purchases Paid'),
                el('strong', { className: 'num' }, formatRupees(report.dailyPurchases)),
              ]),
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Salary Paid'),
                el('strong', { className: 'num' }, formatRupees(report.salaryPaid)),
              ]),
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Fixed Costs Paid'),
                el('strong', { className: 'num' }, formatRupees(report.fixedPaid)),
              ]),
            ]),
          ]),
          el('div', { className: 'card' }, [
            el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Sales Highlights'),
            el('div', { style: 'display:flex;flex-direction:column;gap:8px;font-size:0.92rem;' }, [
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Best Sales Day'),
                el('strong', { className: 'num text-good' }, report.bestDay ? `${formatDateDisplay(report.bestDay.date)} (${formatRupees(report.bestDay.amount)})` : '—'),
              ]),
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Worst Sales Day'),
                el('strong', { className: 'num' }, report.worstDay ? `${formatDateDisplay(report.worstDay.date)} (${formatRupees(report.worstDay.amount)})` : '—'),
              ]),
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Average Daily Sale'),
                el('strong', { className: 'num' }, formatRupees(report.averageDailySale)),
              ]),
            ]),
          ]),
          el('div', { className: 'card' }, [
            el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Month-End Pending & vs Prev'),
            el('div', { style: 'display:flex;flex-direction:column;gap:8px;font-size:0.92rem;' }, [
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Pending to Pay'),
                el('strong', { className: 'num text-bad' }, formatRupees(curData.partyBalances.totalPendingToPay)),
              ]),
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Pending to Receive'),
                el('strong', { className: 'num text-good' }, formatRupees(curData.partyBalances.totalPendingToReceive)),
              ]),
              el('div', { style: 'display:flex;justify-content:space-between;' }, [
                el('span', { className: 'text-muted' }, 'Prev Month Profit'),
                el('strong', { className: 'num' }, hasPrev ? formatRupees(prevReport.profit, { showSign: true }) : 'No prev month'),
              ]),
            ]),
          ]),
        ])
      );

      // Donut + Top 10 items
      const donutCanvas = el('canvas', { 'aria-label': 'Expense breakdown chart' });
      bodyHost.appendChild(
        el('div', { className: 'grid-2' }, [
          el('div', { className: 'card' }, [
            el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Expense Breakdown'),
            report.categoryBreakdown.length > 0
              ? el('div', { className: 'chart-box' }, donutCanvas)
              : el('div', { className: 'text-muted' }, 'No expenses this month.'),
          ]),
          el('div', { className: 'card' }, [
            el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Top 10 Items by Spend'),
            createDataTable(
              [
                { key: 'itemName', label: 'Item' },
                { key: 'amount', label: 'Spend', align: 'right', render: (r) => formatRupees(r.amount) },
                { key: 'pct', label: '%', align: 'right', render: (r) => formatPercent(r.pct) },
              ],
              report.topItems,
              { emptyTitle: 'No items this month' }
            ),
          ]),
        ])
      );

      if (report.categoryBreakdown.length > 0) {
        renderExpenseDonutChart(donutCanvas, report.categoryBreakdown);
      }
    } catch (err) {
      handleError(err, 'Could not load month report');
    }
  }

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Month Report'),
      headerControls,
    ])
  );
  root.appendChild(bodyHost);

  await refresh();
}
