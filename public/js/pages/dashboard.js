/**
 * Screen 2: Home Dashboard (Section 7, FR-17, FR-30, FR-32).
 * Sales first, Expenses second. % arrows only when previous month exists.
 * Profit/Loss always show + or - sign. Missing-days indicator with one-tap fill.
 */
import { el, clearEl } from '../utils/dom.js';
import {
  currentMonthIST,
  prevMonthKey,
  todayIST,
  listDatesInMonth,
  formatMonthLabel,
  formatDateDisplay,
  isBackupReminderDay,
} from '../utils/dates.js';
import { formatRupees, formatPercent } from '../utils/money.js';
import { listMonthSummaries } from '../db/summaries.js';
import { getMonthClosure } from '../db/months.js';
import { loadMonthReportData, closeMonth } from '../services/monthClose.js';
import { computeMonthlyReport } from '../services/reports.js';
import { fetchAllPartyBalances } from '../services/udhaar.js';
import { createStatCard } from '../components/statCard.js';
import { renderSalesExpensesLineChart } from '../components/charts.js';
import { showToast, handleError } from '../components/toast.js';
import { state, setState } from '../state.js';

export async function renderDashboard(root) {
  clearEl(root);
  const monthKey = currentMonthIST();
  const prevMonth = prevMonthKey(monthKey);
  const today = todayIST();

  const bannersHost = el('div', {});
  const statsHost = el('div', { className: 'grid-4' });
  const pendingHost = el('div', { className: 'grid-2' });
  const chartCanvas = el('canvas', { 'aria-label': 'Profit trend chart' });
  const missingHost = el('div', { className: 'card' });

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('div', {}, [
        el('h1', { className: 'page-title' }, 'Welcome Back, Admin!'),
        el('p', { className: 'page-subtitle' }, `${formatMonthLabel(monthKey)} — Cash-basis summary`),
      ]),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
        el('a', { href: '#/add-sales', className: 'btn btn-secondary' }, '+ Add Sales'),
        el('a', { href: '#/add-expenses', className: 'btn btn-primary' }, '+ Add Expenses'),
      ]),
    ])
  );
  root.appendChild(bannersHost);
  root.appendChild(statsHost);
  root.appendChild(
    el('div', { className: 'grid-2', style: 'margin-top:16px;' }, [
      el('div', { className: 'card' }, [
        el('div', { className: 'card-header' }, [
          el('h2', { className: 'card-title' }, 'Pending Payments'),
          el('a', { href: '#/month-report', className: 'text-gold', style: 'font-size:0.86rem;' }, 'View Reports →'),
        ]),
        pendingHost,
      ]),
      el('div', { className: 'card' }, [
        el('div', { className: 'card-header' }, [
          el('h2', { className: 'card-title' }, 'Sales & Expenses Trend'),
        ]),
        el('div', { className: 'chart-box' }, chartCanvas),
      ]),
    ])
  );
  root.appendChild(el('div', { style: 'margin-top:16px;' }, missingHost));

  try {
    const [curData, prevData, summaries, partyRes, prevClosure] = await Promise.all([
      loadMonthReportData(monthKey),
      loadMonthReportData(prevMonth),
      listMonthSummaries(monthKey),
      fetchAllPartyBalances(),
      getMonthClosure(prevMonth),
    ]);

    const prevReport = prevData.report;
    const hasPrev = prevReport.totalSales > 0 || prevReport.totalExpenses > 0;
    const report = computeMonthlyReport({
      monthKey,
      ...curData.raw,
      prevReport: hasPrev ? prevReport : null,
    });

    // Banners: Backup reminder + Offer to close previous month
    clearEl(bannersHost);
    if (isBackupReminderDay(state.settings?.lastBackupAt)) {
      bannersHost.appendChild(
        el('div', { className: 'banner' }, [
          el('span', {}, '💾 Weekly backup reminder: Download a full Excel/JSON backup to keep your data safe.'),
          el('a', { href: '#/settings/backup', className: 'btn btn-sm btn-primary' }, 'Backup Now'),
        ])
      );
    }

    const offerDismissedKey = `ns_close_offer_${prevMonth}`;
    if (
      hasPrev &&
      (!prevClosure || !prevClosure.locked) &&
      !sessionStorage.getItem(offerDismissedKey)
    ) {
      const closePrevBtn = el('button', { type: 'button', className: 'btn btn-sm btn-primary' }, `Close ${formatMonthLabel(prevMonth)}`);
      closePrevBtn.addEventListener('click', async () => {
        closePrevBtn.disabled = true;
        try {
          await closeMonth(prevMonth);
          showToast(`${formatMonthLabel(prevMonth)} closed and locked.`, 'success');
          closePrevBtn.closest('.banner')?.remove();
        } catch (err) {
          handleError(err, 'Could not close previous month');
          closePrevBtn.disabled = false;
        }
      });
      bannersHost.appendChild(
        el('div', { className: 'banner' }, [
          el('span', {}, `🔒 ${formatMonthLabel(prevMonth)} is still open. Close & lock it now?`),
          el('div', { style: 'display:flex;gap:8px;' }, [
            closePrevBtn,
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-secondary',
              onClick: (e) => {
                sessionStorage.setItem(offerDismissedKey, '1');
                e.target.closest('.banner')?.remove();
              },
            }, 'Later'),
          ]),
        ])
      );
    }

    // Stat cards (Sales first, Expenses second)
    clearEl(statsHost);
    const fmtDelta = (d) => {
      if (d === null || d === undefined || !Number.isFinite(d)) return '';
      const arrow = d >= 0 ? '↑' : '↓';
      return `${arrow} ${Math.abs(d).toFixed(1)}% vs last month`;
    };

    statsHost.appendChild(
      createStatCard({
        label: 'Total Sales',
        valueText: formatRupees(report.totalSales),
        deltaText: report.comparison ? fmtDelta(report.comparison.salesDeltaPct) : '',
        deltaPositive: report.comparison?.salesDeltaPct >= 0,
        tone: 'gold',
        icon: '💰',
      })
    );
    statsHost.appendChild(
      createStatCard({
        label: 'Total Expenses',
        valueText: formatRupees(report.totalExpenses),
        deltaText: report.comparison ? fmtDelta(report.comparison.expensesDeltaPct) : '',
        deltaPositive: report.comparison ? report.comparison.expensesDeltaPct <= 0 : null,
        tone: 'gold',
        icon: '🧾',
      })
    );
    statsHost.appendChild(
      createStatCard({
        label: 'Profit',
        valueText: formatRupees(report.profit, { showSign: true }),
        deltaText: report.comparison ? fmtDelta(report.comparison.profitDeltaPct) : '',
        deltaPositive: report.profit >= 0,
        tone: report.profit >= 0 ? 'good' : 'bad',
        icon: report.profit >= 0 ? '📈' : '📉',
      })
    );
    statsHost.appendChild(
      createStatCard({
        label: 'Expense %',
        valueText: formatPercent(report.expensePct),
        deltaText: `Profit Margin: ${formatPercent(report.profitMarginPct)}`,
        tone: 'gold',
        icon: '🥧',
      })
    );

    // Pending payments cards
    clearEl(pendingHost);
    const supPendingCount = partyRes.suppliers.filter((s) => s.pending > 0).length;
    const custPendingCount = partyRes.customers.filter((c) => c.pending > 0).length;
    pendingHost.appendChild(
      el('a', { href: '#/suppliers', className: 'card', style: 'background:#201C18;display:block;' }, [
        el('div', { className: 'text-muted', style: 'font-size:0.84rem;' }, 'To Pay (Suppliers)'),
        el('div', { className: 'stat-value is-bad', style: 'font-size:1.35rem;margin:4px 0;' }, formatRupees(partyRes.totalPendingToPay)),
        el('div', { className: 'text-muted', style: 'font-size:0.8rem;' }, `${supPendingCount} supplier(s)`),
      ])
    );
    pendingHost.appendChild(
      el('a', { href: '#/customers', className: 'card', style: 'background:#201C18;display:block;' }, [
        el('div', { className: 'text-muted', style: 'font-size:0.84rem;' }, 'To Receive (Customers)'),
        el('div', { className: 'stat-value is-good', style: 'font-size:1.35rem;margin:4px 0;' }, formatRupees(partyRes.totalPendingToReceive)),
        el('div', { className: 'text-muted', style: 'font-size:0.8rem;' }, `${custPendingCount} customer(s)`),
      ])
    );

    // Trend chart from dailySummaries
    const summaryMap = Object.fromEntries(summaries.map((s) => [s.id, s]));
    const datesUpToToday = listDatesInMonth(monthKey).filter((d) => d <= today);
    renderSalesExpensesLineChart(chartCanvas, {
      labels: datesUpToToday.map((d) => d.slice(8)),
      salesData: datesUpToToday.map((d) => summaryMap[d]?.salesReceived || 0),
      expensesData: datesUpToToday.map((d) => summaryMap[d]?.expensesPaid || 0),
    });

    // Missing days indicator (TRD §12)
    const missingDates = datesUpToToday.filter(
      (d) => !summaryMap[d] || (summaryMap[d].salesReceived === 0 && summaryMap[d].expensesPaid === 0)
    );
    clearEl(missingHost);
    missingHost.appendChild(
      el('div', { className: 'card-header' }, [
        el('h2', { className: 'card-title' }, 'Missing Days This Month'),
        el('span', { className: 'text-muted', style: 'font-size:0.84rem;' }, `${missingDates.length} day(s) without entries`),
      ])
    );
    if (missingDates.length === 0) {
      missingHost.appendChild(el('div', { className: 'text-good' }, 'All days up to today have entries.'));
    } else {
      missingHost.appendChild(
        el(
          'div',
          { className: 'quick-chips' },
          missingDates.map((d) =>
            el(
              'button',
              {
                type: 'button',
                className: 'quick-chip',
                onClick: () => {
                  setState({ selectedDate: d });
                  window.location.hash = '#/day-detail';
                },
              },
              formatDateDisplay(d)
            )
          )
        )
      );
    }
  } catch (err) {
    handleError(err, 'Could not load dashboard');
  }
}
