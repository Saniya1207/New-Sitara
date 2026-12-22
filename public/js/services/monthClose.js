/**
 * Month Close (frozen snapshot), Month Reopen (re-auth required), and Rebuild Totals.
 */
import {
  collection,
  doc,
  getDocs,
  writeBatch,
  query,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from '../firebase.js';
import { reauthAdmin } from '../auth.js';
import { addAuditToBatch } from '../db/audit.js';
import { listExpensesByMonth } from '../db/expenses.js';
import { listDailySalesByMonth } from '../db/sales.js';
import { listCreditSales, listPartyPayments } from '../db/payments.js';
import { listParties } from '../db/parties.js';
import { listSalaryEntries } from '../db/salary.js';
import { listFixedCosts } from '../db/fixedCosts.js';
import { listCategories } from '../db/categories.js';
import { computeMonthlyReport, computePartyBalances } from './reports.js';
import { computeDaySummary } from './summary.js';
import { daysInMonth } from '../utils/dates.js';

export async function loadMonthReportData(monthKey) {
  const [dailySales, expenses, partyPayments, salaryEntries, fixedCosts, categories, parties, creditSales] =
    await Promise.all([
      listDailySalesByMonth(monthKey),
      listExpensesByMonth(monthKey),
      listPartyPayments({ monthKey }),
      listSalaryEntries({ monthKey }),
      listFixedCosts({ monthKey }),
      listCategories(),
      listParties(),
      listCreditSales(),
    ]);

  const monthEndDate = `${monthKey}-${String(daysInMonth(monthKey)).padStart(2, '0')}`;
  const [allExpenses, allPayments] = await Promise.all([
    getDocs(collection(db, 'expenses')).then((s) => s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    listPartyPayments(),
  ]);

  const partyBalances = computePartyBalances({
    parties,
    expenses: allExpenses,
    creditSales,
    partyPayments: allPayments,
    asOfDate: monthEndDate,
  });

  const report = computeMonthlyReport({
    monthKey,
    dailySales,
    expenses,
    partyPayments,
    salaryEntries,
    fixedCosts,
    categories,
  });

  return {
    report,
    partyBalances,
    raw: { dailySales, expenses, partyPayments, salaryEntries, fixedCosts, categories },
  };
}

export async function closeMonth(monthKey) {
  const { report, partyBalances } = await loadMonthReportData(monthKey);
  const now = Date.now();
  const payload = {
    locked: true,
    closedAt: now,
    reopenedAt: null,
    snapshot: {
      ...report,
      pendingToPayAtEnd: partyBalances.totalPendingToPay,
      pendingToReceiveAtEnd: partyBalances.totalPendingToReceive,
    },
    updatedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'monthClosures', monthKey), payload, { merge: true });
  addAuditToBatch(batch, 'monthClosures', monthKey, 'CLOSE_MONTH', null, { monthKey, closedAt: now });
  await batch.commit();
  return payload;
}

export async function reopenMonth(monthKey, password) {
  await reauthAdmin(password);
  const now = Date.now();
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'monthClosures', monthKey),
    { locked: false, reopenedAt: now, updatedAt: now },
    { merge: true }
  );
  addAuditToBatch(batch, 'monthClosures', monthKey, 'REOPEN_MONTH', { locked: true }, { locked: false, reopenedAt: now });
  await batch.commit();
}

/**
 * Settings > Rebuild Totals: recalculates every dailySummary from raw records.
 */
export async function rebuildAllTotals() {
  const [expSnap, saleSnap, paySnap, closureSnap] = await Promise.all([
    getDocs(collection(db, 'expenses')),
    getDocs(collection(db, 'dailySales')),
    getDocs(collection(db, 'partyPayments')),
    getDocs(collection(db, 'monthClosures')),
  ]);

  const lockedMonths = new Set(
    closureSnap.docs.filter((d) => d.data().locked === true).map((d) => d.id)
  );

  const expensesByDate = {};
  for (const d of expSnap.docs) {
    const e = { id: d.id, ...d.data() };
    if (!e.deletedAt && e.date) {
      (expensesByDate[e.date] ||= []).push(e);
    }
  }
  const salesByDate = {};
  for (const d of saleSnap.docs) {
    const s = { id: d.id, ...d.data() };
    if (!s.deletedAt) salesByDate[d.id] = s;
  }
  const paymentsByDate = {};
  for (const d of paySnap.docs) {
    const p = { id: d.id, ...d.data() };
    if (!p.deletedAt && p.date) {
      (paymentsByDate[p.date] ||= []).push(p);
    }
  }

  const allDates = new Set([
    ...Object.keys(expensesByDate),
    ...Object.keys(salesByDate),
    ...Object.keys(paymentsByDate),
  ]);

  let rebuilt = 0;
  let skippedLocked = 0;
  const datesArr = Array.from(allDates).sort();

  for (let i = 0; i < datesArr.length; i += 8) {
    const chunk = datesArr.slice(i, i + 8);
    const batch = writeBatch(db);
    let ops = 0;
    for (const dateStr of chunk) {
      const mk = dateStr.slice(0, 7);
      if (lockedMonths.has(mk)) {
        skippedLocked++;
        continue;
      }
      const sum = computeDaySummary(
        dateStr,
        expensesByDate[dateStr] || [],
        salesByDate[dateStr] || null,
        paymentsByDate[dateStr] || []
      );
      batch.set(doc(db, 'dailySummaries', dateStr), sum);
      rebuilt++;
      ops++;
    }
    if (ops > 0) await batch.commit();
  }

  return { rebuilt, skippedLocked };
}
