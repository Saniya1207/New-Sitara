import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMonthlyReport,
  computePartyBalances,
  computeStaffSalarySummary,
  computeYearlySummary,
} from '../public/js/services/reports.js';
import { parseRupeesToPaise, formatRupees, formatPercent } from '../public/js/utils/money.js';

test('Money utilities: paise rounding and Indian en-IN formatting', () => {
  assert.equal(parseRupeesToPaise('7,48,318'), 74831800);
  assert.equal(parseRupeesToPaise('1250.55'), 125055);
  assert.equal(parseRupeesToPaise('0.10'), 10);
  assert.equal(formatRupees(74831800), '₹7,48,318');
  assert.equal(formatRupees(-150000), '-₹1,500');
  assert.equal(formatRupees(25966600, { showSign: true }), '+₹2,59,666');
  assert.equal(formatPercent(null), '—');
});

test('Full sample month cash-basis report with udhaar, salary, fixed costs', () => {
  const report = computeMonthlyReport({
    monthKey: '2026-12',
    dailySales: [
      { id: '2026-12-01', monthKey: '2026-12', cash: 1000000, upi: 500000, card: 200000 }, // ₹17,000
      { id: '2026-12-02', monthKey: '2026-12', cash: 1500000, upi: 800000, card: 0 },      // ₹23,000
    ],
    expenses: [
      // Paid at entry: ₹1,200
      { date: '2026-12-01', monthKey: '2026-12', itemId: 'gas', itemName: 'Gas', categoryId: 'cat-fuel', amount: 120000, paidAtEntry: 120000 },
      // Udhaar: ₹5,000 bought, ₹0 paid at entry (must NOT count in Dec expenses unless paid!)
      { date: '2026-12-01', monthKey: '2026-12', itemId: 'rice', itemName: 'Rice', categoryId: 'cat-grocery', amount: 500000, paidAtEntry: 0, partyId: 'sup-1' },
      // Partial: ₹3,000 bought, ₹1,000 paid at entry
      { date: '2026-12-02', monthKey: '2026-12', itemId: 'oil', itemName: 'Oil', categoryId: 'cat-grocery', amount: 300000, paidAtEntry: 100000, partyId: 'sup-1' },
    ],
    partyPayments: [
      // Customer pays ₹2,500 on 2026-12-05 -> counts in Dec sales
      { date: '2026-12-05', monthKey: '2026-12', partyId: 'cust-1', direction: 'RECEIVED_FROM_CUSTOMER', amount: 250000 },
      // Supplier paid ₹2,000 on 2026-12-06 -> counts in Dec purchases
      { date: '2026-12-06', monthKey: '2026-12', partyId: 'sup-1', direction: 'PAID_TO_SUPPLIER', amount: 200000 },
    ],
    salaryEntries: [
      { monthKey: '2026-12', staffId: 'st-1', type: 'SALARY', amount: 1500000 },
      { monthKey: '2026-12', staffId: 'st-1', type: 'BONUS', amount: 200000 },
      { monthKey: '2026-12', staffId: 'st-2', type: 'ADVANCE', amount: 300000 },
      { monthKey: '2026-12', staffId: 'st-1', type: 'DEDUCTION', amount: 100000 },
    ],
    fixedCosts: [
      { monthKey: '2026-12', typeId: 'rent', amount: 2500000, status: 'PAID', paidOn: '2026-12-01' },
      { monthKey: '2026-12', typeId: 'elec', amount: 450000, status: 'UNPAID', paidOn: null }, // unpaid -> excluded
    ],
  });

  // TotalSales = 17,000 + 23,000 + 2,500 = 42,500 (4,250,000 paise)
  assert.equal(report.totalSales, 4250000);
  // DailyPurchases = (1,200 + 0 + 1,000) + 2,000 = 4,200 (420,000 paise)
  assert.equal(report.dailyPurchases, 420000);
  // SalaryPaid = 15,000 + 2,000 + 3,000 - 1,000 = 19,000 (1,900,000 paise)
  assert.equal(report.salaryPaid, 1900000);
  // FixedPaid = 25,000 (2,500,000 paise)
  assert.equal(report.fixedPaid, 2500000);
  // TotalExpenses = 4,200 + 19,000 + 25,000 = 48,200 (4,820,000 paise)
  assert.equal(report.totalExpenses, 4820000);
  // Profit = 42,500 - 48,200 = -5,700 (-570,000 paise)
  assert.equal(report.profit, -570000);
  assert.equal(report.bestDay.date, '2026-12-02');
  assert.equal(report.worstDay.date, '2026-12-01');
});

test('Udhaar bought in Nov and paid in Dec: only Dec reflects the payment', () => {
  const expenses = [
    { date: '2026-11-20', monthKey: '2026-11', itemId: 'rice', itemName: 'Rice', amount: 1000000, paidAtEntry: 0, partyId: 'sup-1' },
  ];
  const partyPayments = [
    { date: '2026-12-10', monthKey: '2026-12', partyId: 'sup-1', direction: 'PAID_TO_SUPPLIER', amount: 600000 },
  ];

  const nov = computeMonthlyReport({ monthKey: '2026-11', expenses, partyPayments });
  const dec = computeMonthlyReport({ monthKey: '2026-12', expenses, partyPayments });

  assert.equal(nov.dailyPurchases, 0);
  assert.equal(dec.dailyPurchases, 600000);

  const balances = computePartyBalances({
    parties: [{ id: 'sup-1', name: 'Fresh Mart', type: 'SUPPLIER', openingBalance: 100000 }],
    expenses,
    partyPayments,
  });
  // Opening ₹1,000 + Udhaar ₹10,000 - Paid ₹6,000 = ₹5,000 pending
  assert.equal(balances.totalPendingToPay, 500000);
});

test('Zero-sales month guards division by zero', () => {
  const r = computeMonthlyReport({
    monthKey: '2026-10',
    expenses: [{ date: '2026-10-01', monthKey: '2026-10', amount: 50000, paidAtEntry: 50000 }],
  });
  assert.equal(r.totalSales, 0);
  assert.equal(r.totalExpenses, 50000);
  assert.equal(r.profit, -50000);
  assert.equal(r.profitMarginPct, null);
  assert.equal(r.expensePct, null);
});

test('Staff salary due = monthlySalary - advances - paid - deductions', () => {
  const res = computeStaffSalarySummary({
    monthKey: '2026-12',
    staffList: [{ id: 's1', name: 'Ayesha', monthlySalary: 1500000 }],
    salaryEntries: [
      { staffId: 's1', monthKey: '2026-12', type: 'ADVANCE', amount: 300000 },
      { staffId: 's1', monthKey: '2026-12', type: 'SALARY', amount: 1000000 },
      { staffId: 's1', monthKey: '2026-12', type: 'BONUS', amount: 200000 },
      { staffId: 's1', monthKey: '2026-12', type: 'DEDUCTION', amount: 50000 },
    ],
  });
  assert.equal(res[0].salaryDue, 150000); // 15000 - 3000 - 10000 - 500 = 1500
  assert.equal(res[0].netPaid, 1450000);  // 10000 + 3000 + 2000 - 500 = 14500
});

test('Yearly summary aggregates 12 months', () => {
  const y = computeYearlySummary('2026', [
    { monthKey: '2026-01', totalSales: 1000000, totalExpenses: 600000, profit: 400000 },
    { monthKey: '2026-02', totalSales: 2000000, totalExpenses: 1200000, profit: 800000 },
  ]);
  assert.equal(y.months.length, 12);
  assert.equal(y.totalSales, 3000000);
  assert.equal(y.totalExpenses, 1800000);
  assert.equal(y.profit, 1200000);
});
