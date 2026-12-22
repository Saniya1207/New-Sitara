/**
 * Chart.js wrappers in the New Sitara gold palette (using local vendor/chart.umd.js).
 */
const GOLD_PALETTE = [
  '#D9AE4F',
  '#7BC47F',
  '#BC8136',
  '#F6E2A0',
  '#E07A6A',
  '#A6894B',
  '#8FA98E',
  '#6C502C',
];

function getChart() {
  return window.Chart;
}

export function renderSalesExpensesLineChart(canvas, { labels, salesData, expensesData }) {
  const Chart = getChart();
  if (!Chart || !canvas) return null;
  return new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Sales',
          data: salesData.map((p) => p / 100),
          borderColor: '#D9AE4F',
          backgroundColor: 'rgba(217, 174, 79, 0.16)',
          tension: 0.3,
          fill: true,
        },
        {
          label: 'Expenses',
          data: expensesData.map((p) => p / 100),
          borderColor: '#E07A6A',
          backgroundColor: 'rgba(224, 122, 106, 0.08)',
          tension: 0.3,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#F4E9D0' } } },
      scales: {
        x: { ticks: { color: '#B8A98E' }, grid: { color: 'rgba(108,80,44,0.2)' } },
        y: { ticks: { color: '#B8A98E' }, grid: { color: 'rgba(108,80,44,0.2)' } },
      },
    },
  });
}

export function renderGroupedBarChart(canvas, { labels, salesData, expensesData }) {
  const Chart = getChart();
  if (!Chart || !canvas) return null;
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Sales',
          data: salesData.map((p) => p / 100),
          backgroundColor: '#D9AE4F',
          borderRadius: 4,
        },
        {
          label: 'Expenses',
          data: expensesData.map((p) => p / 100),
          backgroundColor: '#6C502C',
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#F4E9D0' } } },
      scales: {
        x: { ticks: { color: '#B8A98E' }, grid: { display: false } },
        y: { ticks: { color: '#B8A98E' }, grid: { color: 'rgba(108,80,44,0.2)' } },
      },
    },
  });
}

export function renderExpenseDonutChart(canvas, breakdown) {
  const Chart = getChart();
  if (!Chart || !canvas) return null;
  return new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: breakdown.map((b) => b.name),
      datasets: [
        {
          data: breakdown.map((b) => b.amount / 100),
          backgroundColor: breakdown.map((_, i) => GOLD_PALETTE[i % GOLD_PALETTE.length]),
          borderColor: '#1A1714',
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { color: '#F4E9D0', boxWidth: 12 },
        },
      },
    },
  });
}
