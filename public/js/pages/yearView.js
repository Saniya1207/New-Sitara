/**
 * Screen 7: Year View (FR-26).
 * Month-by-month chart (Sales vs Expenses) and yearly totals table.
 */
import { el, clearEl } from '../utils/dom.js';
import { currentMonthIST, formatMonthShort } from '../utils/dates.js';
import { formatRupees, formatPercent } from '../utils/money.js';
import { listMonthSummaries } from '../db/summaries.js';
import { listSalaryEntries } from '../db/salary.js';
import { listFixedCosts } from '../db/fixedCosts.js';
import { computeYearlySummary } from '../services/reports.js';
import { renderGroupedBarChart } from '../components/charts.js';
import { createStatCard } from '../components/statCard.js';
import { createDataTable } from '../components/dataTable.js';
import { handleError } from '../components/toast.js';
import { state } from '../state.js';

export async function renderYearView(root) {
  clearEl(root);
  const currentYear = Number(currentMonthIST().slice(0, 4));
  const firstYear = Number((state.settings?.firstEntryMonth || currentMonthIST()).slice(0, 4));
  let selectedYear = String(currentYear);

  const years = [];
  for (let y = currentYear; y >= Math.min(firstYear, currentYear); y--) {
    years.push(String(y));
  }

  const yearSelect = el(
    'select',
    {
      className: 'select',
      style: 'max-width:140px;',
      'aria-label': 'Select year',
      onChange: () => {
        selectedYear = yearSelect.value;
        refresh();
      },
    },
    years.map((y) => el('option', { value: y, selected: y === selectedYear }, y))
  );

  const statsHost = el('div', { className: 'grid-3' });
  const chartCanvas = el('canvas', { 'aria-label': 'Yearly sales vs expenses' });
  const tableHost = el('div', { className: 'card' });

  async function refresh() {
    try {
      const monthKeys = Array.from({ length: 12 }, (_, i) => `${selectedYear}-${String(i + 1).padStart(2, '0')}`);
      const [allSummaries, allSalaries, allFixed] = await Promise.all([
        Promise.all(monthKeys.map((mk) => listMonthSummaries(mk))),
        listSalaryEntries(),
        listFixedCosts(),
      ]);

      const monthlyReports = monthKeys.map((mk, idx) => {
        const sums = allSummaries[idx];
        const sales = sums.reduce((a, s) => a + (Number(s.salesReceived) || 0), 0);
        const dailyExp = sums.reduce((a, s) => a + (Number(s.expensesPaid) || 0), 0);
        const salExp = allSalaries
          .filter((s) => s.monthKey === mk)
          .reduce((a, s) => a + (s.type === 'DEDUCTION' ? -(Number(s.amount) || 0) : (Number(s.amount) || 0)), 0);
        const fixExp = allFixed
          .filter((f) => f.status === 'PAID' && f.paidOn && f.paidOn.startsWith(mk))
          .reduce((a, f) => a + (Number(f.amount) || 0), 0);
        const totalExpenses = dailyExp + salExp + fixExp;
        const profit = sales - totalExpenses;
        return {
          monthKey: mk,
          totalSales: sales,
          totalExpenses,
          profit,
          profitMarginPct: sales > 0 ? (profit / sales) * 100 : null,
          expensePct: sales > 0 ? (totalExpenses / sales) * 100 : null,
        };
      });

      const yearly = computeYearlySummary(selectedYear, monthlyReports);

      clearEl(statsHost);
      statsHost.appendChild(createStatCard({ label: 'Yearly Sales', valueText: formatRupees(yearly.totalSales), tone: 'gold' }));
      statsHost.appendChild(createStatCard({ label: 'Yearly Expenses', valueText: formatRupees(yearly.totalExpenses), tone: 'gold' }));
      statsHost.appendChild(
        createStatCard({
          label: 'Yearly Profit',
          valueText: formatRupees(yearly.profit, { showSign: true }),
          deltaText: `Margin: ${formatPercent(yearly.profitMarginPct)}`,
          tone: yearly.profit >= 0 ? 'good' : 'bad',
        })
      );

      renderGroupedBarChart(chartCanvas, {
        labels: yearly.months.map((m) => formatMonthShort(m.monthKey)),
        salesData: yearly.months.map((m) => m.totalSales),
        expensesData: yearly.months.map((m) => m.totalExpenses),
      });

      clearEl(tableHost);
      tableHost.appendChild(el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, `Monthly Summary — ${selectedYear}`));
      tableHost.appendChild(
        createDataTable(
          [
            { key: 'monthKey', label: 'Month', render: (r) => formatMonthShort(r.monthKey) },
            { key: 'totalSales', label: 'Sales', align: 'right', render: (r) => formatRupees(r.totalSales) },
            { key: 'totalExpenses', label: 'Expenses', align: 'right', render: (r) => formatRupees(r.totalExpenses) },
            {
              key: 'profit',
              label: 'Profit',
              align: 'right',
              render: (r) =>
                el('span', { className: r.profit >= 0 ? 'text-good' : 'text-bad' }, formatRupees(r.profit, { showSign: true })),
            },
            { key: 'profitMarginPct', label: 'Margin %', align: 'right', render: (r) => formatPercent(r.profitMarginPct) },
          ],
          yearly.months
        )
      );
    } catch (err) {
      handleError(err, 'Could not load year view');
    }
  }

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Year View'),
      yearSelect,
    ])
  );
  root.appendChild(statsHost);
  root.appendChild(
    el('div', { className: 'card', style: 'margin-top:16px;' }, [
      el('h3', { className: 'card-title', style: 'margin-bottom:10px;' }, 'Sales vs Expenses'),
      el('div', { className: 'chart-box' }, chartCanvas),
    ])
  );
  root.appendChild(el('div', { style: 'margin-top:16px;' }, tableHost));

  await refresh();
}
