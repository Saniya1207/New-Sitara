/**
 * Pure cash-basis financial calculation formulas (TRD §3, PRD §4).
 * Zero Firebase imports so this module is 100% unit-testable in Node.
 * All money values are integer paise.
 */

export function computeMonthlyReport({
  monthKey,
  dailySales = [],
  expenses = [],
  partyPayments = [],
  salaryEntries = [],
  fixedCosts = [],
  dailySummaries = [],
  categories = [],
  prevReport = null,
} = {}) {
  const activeSales = dailySales.filter((s) => !s.deletedAt && (!monthKey || s.monthKey === monthKey));
  const activeExpenses = expenses.filter((e) => !e.deletedAt && (!monthKey || e.monthKey === monthKey));
  const activePayments = partyPayments.filter((p) => !p.deletedAt && (!monthKey || p.monthKey === monthKey));
  const activeSalaries = salaryEntries.filter((s) => !s.deletedAt && (!monthKey || s.monthKey === monthKey));
  const activeFixed = fixedCosts.filter(
    (f) => !f.deletedAt && f.status === 'PAID' && (!monthKey || (f.paidOn && f.paidOn.slice(0, 7) === monthKey))
  );

  // 1. TotalSales(month)
  let counterSales = 0;
  for (const s of activeSales) {
    counterSales += (Number(s.cash) || 0) + (Number(s.upi) || 0) + (Number(s.card) || 0);
  }
  let customerCollections = 0;
  let supplierPayments = 0;
  for (const p of activePayments) {
    if (p.direction === 'RECEIVED_FROM_CUSTOMER') customerCollections += Number(p.amount) || 0;
    else if (p.direction === 'PAID_TO_SUPPLIER') supplierPayments += Number(p.amount) || 0;
  }
  const totalSales = counterSales + customerCollections;

  // 2. DailyPurchases(month)
  let paidAtEntryTotal = 0;
  const byCategoryMap = {};
  const byItemMap = {};

  for (const e of activeExpenses) {
    const paid = Number(e.paidAtEntry) || 0;
    const amt = Number(e.amount) || 0;
    paidAtEntryTotal += paid;
    if (paid > 0) {
      const catId = e.categoryId || 'uncategorized';
      byCategoryMap[catId] = (byCategoryMap[catId] || 0) + paid;
    }
    const itemKey = e.itemId || e.itemName || 'Unknown';
    if (!byItemMap[itemKey]) {
      byItemMap[itemKey] = { itemId: e.itemId || itemKey, itemName: e.itemName || 'Unknown', amount: 0, count: 0 };
    }
    byItemMap[itemKey].amount += amt;
    byItemMap[itemKey].count += 1;
  }
  if (supplierPayments > 0) {
    byCategoryMap['udhaar-cleared'] = (byCategoryMap['udhaar-cleared'] || 0) + supplierPayments;
  }
  const dailyPurchases = paidAtEntryTotal + supplierPayments;

  // 3. SalaryPaid(month) = SALARY + BONUS + ADVANCE - DEDUCTION
  let salaryPaid = 0;
  for (const s of activeSalaries) {
    const amt = Number(s.amount) || 0;
    if (s.type === 'DEDUCTION') salaryPaid -= amt;
    else salaryPaid += amt;
  }
  if (salaryPaid > 0) {
    byCategoryMap['salary'] = (byCategoryMap['salary'] || 0) + salaryPaid;
  }

  // 4. FixedPaid(month)
  let fixedPaid = 0;
  for (const f of activeFixed) {
    fixedPaid += Number(f.amount) || 0;
  }
  if (fixedPaid > 0) {
    byCategoryMap['fixed-costs'] = (byCategoryMap['fixed-costs'] || 0) + fixedPaid;
  }

  // 5. Totals & Margins
  const totalExpenses = dailyPurchases + salaryPaid + fixedPaid;
  const profit = totalSales - totalExpenses;
  const profitMarginPct = totalSales > 0 ? (profit / totalSales) * 100 : null;
  const expensePct = totalSales > 0 ? (totalExpenses / totalSales) * 100 : null;

  // Category breakdown
  const catNames = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  catNames['udhaar-cleared'] = 'Supplier Udhaar Paid';
  catNames['salary'] = 'Salary & Staff';
  catNames['fixed-costs'] = 'Fixed Costs';
  catNames['uncategorized'] = 'Other';

  const categoryBreakdown = Object.entries(byCategoryMap)
    .map(([categoryId, amount]) => ({
      categoryId,
      name: catNames[categoryId] || categoryId,
      amount,
      pct: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Top 10 items by spend
  const topItems = Object.values(byItemMap)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10)
    .map((it) => ({
      ...it,
      pct: totalExpenses > 0 ? (it.amount / totalExpenses) * 100 : 0,
    }));

  // Best/worst sales day & average daily sale (from dailySales or dailySummaries)
  const daySalesList = [];
  if (activeSales.length > 0) {
    for (const s of activeSales) {
      const val = (Number(s.cash) || 0) + (Number(s.upi) || 0) + (Number(s.card) || 0);
      if (val > 0) daySalesList.push({ date: s.id || s.date, amount: val });
    }
  } else if (dailySummaries.length > 0) {
    for (const d of dailySummaries) {
      if (!d.deletedAt && d.salesReceived > 0) {
        daySalesList.push({ date: d.id, amount: d.salesReceived });
      }
    }
  }
  daySalesList.sort((a, b) => b.amount - a.amount);
  const bestDay = daySalesList[0] || null;
  const worstDay = daySalesList.length > 0 ? daySalesList[daySalesList.length - 1] : null;
  const averageDailySale = daySalesList.length > 0
    ? Math.round(daySalesList.reduce((acc, d) => acc + d.amount, 0) / daySalesList.length)
    : 0;

  // Previous month comparison (only when prevReport exists and has non-zero baseline)
  let comparison = null;
  if (prevReport && (prevReport.totalSales > 0 || prevReport.totalExpenses > 0)) {
    comparison = {
      salesDeltaPct: prevReport.totalSales > 0 ? ((totalSales - prevReport.totalSales) / prevReport.totalSales) * 100 : null,
      expensesDeltaPct: prevReport.totalExpenses > 0 ? ((totalExpenses - prevReport.totalExpenses) / prevReport.totalExpenses) * 100 : null,
      profitDeltaPct: prevReport.profit !== 0 ? ((profit - prevReport.profit) / Math.abs(prevReport.profit)) * 100 : null,
    };
  }

  return {
    monthKey,
    counterSales,
    customerCollections,
    totalSales,
    paidAtEntryTotal,
    supplierPayments,
    dailyPurchases,
    salaryPaid,
    fixedPaid,
    totalExpenses,
    profit,
    profitMarginPct,
    expensePct,
    categoryBreakdown,
    topItems,
    bestDay,
    worstDay,
    averageDailySale,
    comparison,
  };
}

/**
 * Pure calculation of PendingToPay (suppliers) and PendingToReceive (customers).
 * Optionally pass asOfDate (YYYY-MM-DD) for month-end balances.
 */
export function computePartyBalances({
  parties = [],
  expenses = [],
  creditSales = [],
  partyPayments = [],
  asOfDate = null,
} = {}) {
  const activeParties = parties.filter((p) => !p.deletedAt);
  const activeExpenses = expenses.filter((e) => !e.deletedAt && (!asOfDate || e.date <= asOfDate));
  const activeCredits = creditSales.filter((c) => !c.deletedAt && (!asOfDate || c.date <= asOfDate));
  const activePayments = partyPayments.filter((p) => !p.deletedAt && (!asOfDate || p.date <= asOfDate));

  const supplierList = [];
  const customerList = [];
  let totalPendingToPay = 0;
  let totalPendingToReceive = 0;

  for (const party of activeParties) {
    const opening = Number(party.openingBalance) || 0;

    if (party.type === 'SUPPLIER' || party.type === 'BOTH') {
      let udhaarBought = 0;
      let oldestDate = null;
      for (const e of activeExpenses) {
        if (e.partyId === party.id) {
          const unpaid = (Number(e.amount) || 0) - (Number(e.paidAtEntry) || 0);
          if (unpaid > 0) {
            udhaarBought += unpaid;
            if (!oldestDate || e.date < oldestDate) oldestDate = e.date;
          }
        }
      }
      let paid = 0;
      for (const p of activePayments) {
        if (p.partyId === party.id && p.direction === 'PAID_TO_SUPPLIER') {
          paid += Number(p.amount) || 0;
        }
      }
      const pending = opening + udhaarBought - paid;
      if (pending > 0) totalPendingToPay += pending;
      supplierList.push({
        party,
        opening,
        udhaarBought,
        paid,
        pending,
        oldestDate: pending > 0 ? oldestDate : null,
      });
    }

    if (party.type === 'CUSTOMER' || party.type === 'BOTH') {
      let creditGiven = 0;
      let oldestDate = null;
      for (const c of activeCredits) {
        if (c.partyId === party.id) {
          const amt = Number(c.amount) || 0;
          if (amt > 0) {
            creditGiven += amt;
            if (!oldestDate || c.date < oldestDate) oldestDate = c.date;
          }
        }
      }
      let received = 0;
      for (const p of activePayments) {
        if (p.partyId === party.id && p.direction === 'RECEIVED_FROM_CUSTOMER') {
          received += Number(p.amount) || 0;
        }
      }
      const pending = opening + creditGiven - received;
      if (pending > 0) totalPendingToReceive += pending;
      customerList.push({
        party,
        opening,
        creditGiven,
        received,
        pending,
        oldestDate: pending > 0 ? oldestDate : null,
      });
    }
  }

  // Ageing sort: oldest pending first
  const sortOldestFirst = (a, b) => {
    if (a.pending > 0 && b.pending <= 0) return -1;
    if (b.pending > 0 && a.pending <= 0) return 1;
    if (a.oldestDate && b.oldestDate) return a.oldestDate.localeCompare(b.oldestDate);
    return b.pending - a.pending;
  };

  supplierList.sort(sortOldestFirst);
  customerList.sort(sortOldestFirst);

  return {
    suppliers: supplierList,
    customers: customerList,
    totalPendingToPay,
    totalPendingToReceive,
  };
}

/**
 * Pure calculation of salary due per staff member for a month (FR-20).
 */
export function computeStaffSalarySummary({ staffList = [], salaryEntries = [], monthKey } = {}) {
  const activeEntries = salaryEntries.filter((s) => !s.deletedAt && (!monthKey || s.monthKey === monthKey));
  return staffList
    .filter((st) => !st.deletedAt)
    .map((st) => {
      const entries = activeEntries.filter((e) => e.staffId === st.id);
      let salary = 0;
      let advance = 0;
      let bonus = 0;
      let deduction = 0;
      for (const e of entries) {
        const amt = Number(e.amount) || 0;
        if (e.type === 'SALARY') salary += amt;
        else if (e.type === 'ADVANCE') advance += amt;
        else if (e.type === 'BONUS') bonus += amt;
        else if (e.type === 'DEDUCTION') deduction += amt;
      }
      const baseSalary = Number(st.monthlySalary) || 0;
      const netPaid = salary + advance + bonus - deduction;
      const salaryDue = Math.max(0, baseSalary - advance - salary - deduction);
      return {
        staff: st,
        baseSalary,
        salary,
        advance,
        bonus,
        deduction,
        netPaid,
        salaryDue,
      };
    });
}

/**
 * Aggregate 12 monthly reports into a yearly summary (FR-26).
 */
export function computeYearlySummary(year, monthlyReports = []) {
  const byMonth = Object.fromEntries(monthlyReports.map((r) => [r.monthKey, r]));
  const months = [];
  let totalSales = 0;
  let totalExpenses = 0;

  for (let m = 1; m <= 12; m++) {
    const mk = `${year}-${String(m).padStart(2, '0')}`;
    const r = byMonth[mk] || {
      monthKey: mk,
      totalSales: 0,
      totalExpenses: 0,
      profit: 0,
      profitMarginPct: null,
      expensePct: null,
    };
    totalSales += r.totalSales;
    totalExpenses += r.totalExpenses;
    months.push(r);
  }

  const profit = totalSales - totalExpenses;
  return {
    year,
    months,
    totalSales,
    totalExpenses,
    profit,
    profitMarginPct: totalSales > 0 ? (profit / totalSales) * 100 : null,
    expensePct: totalSales > 0 ? (totalExpenses / totalSales) * 100 : null,
  };
}
