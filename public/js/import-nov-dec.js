/**
 * Idempotent importer for New Sitara notebook records: 1 Nov 2026 to 5 Dec 2026.
 * Uses deterministic document IDs so running twice never creates duplicates.
 * All amounts are converted to integer paise (* 100).
 */
import {
  doc,
  writeBatch,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from './firebase.js';
import { computeDaySummary } from './services/summary.js';
import { saveAppSettings } from './db/months.js';
import { setState } from './state.js';

// [date, totalSalesRupees, [[itemName, categoryId, amountRupees], ...]]
const NOTEBOOK_DAYS = [
  ['2026-11-01', 29460, [
    ['Lollipop', 'cat-sweets', 800], ['Oil', 'cat-grocery', 2450], ['Rice', 'cat-grocery', 1500],
    ['Mutton', 'cat-meat', 1120], ['Gas', 'cat-fuel', 2780], ['Chinese', 'cat-grocery', 805],
    ['Pav', 'cat-bakery', 1670], ['Onion', 'cat-vegetables', 3850],
  ]],
  ['2026-11-02', 24612, [
    ['Cola', 'cat-beverages', 3979], ['Jira Soda', 'cat-beverages', 195], ['Oil', 'cat-grocery', 2450],
    ['Gas', 'cat-fuel', 2480], ['Pav', 'cat-bakery', 1439], ['Ration', 'cat-grocery', 3525],
    ['Bhaji', 'cat-vegetables', 620], ['Mutton', 'cat-meat', 1300], ['Chinese', 'cat-grocery', 1815],
    ['Gulab Jamun', 'cat-sweets', 280],
  ]],
  ['2026-11-03', 21886, [
    ['Onion', 'cat-vegetables', 6025], ['Garlic', 'cat-vegetables', 450], ['Lemon', 'cat-vegetables', 320],
    ['Oil', 'cat-grocery', 2450], ['Mayo', 'cat-grocery', 100], ['Lollipop', 'cat-sweets', 800],
    ['Dal', 'cat-grocery', 2725], ['Maida', 'cat-grocery', 1825], ['Coal', 'cat-fuel', 1716],
    ['Pav', 'cat-bakery', 1660], ['Ration', 'cat-grocery', 2800], ['Bhaji', 'cat-vegetables', 765],
  ]],
  ['2026-11-04', 26014, [
    ['Dhaniya Powder', 'cat-grocery', 2325], ['Pav', 'cat-bakery', 1044], ['Gulab Jamun', 'cat-sweets', 280],
    ['Pani', 'cat-beverages', 300], ['Bhaji', 'cat-vegetables', 690],
  ]],
  ['2026-11-05', 24123, [
    ['Chaas', 'cat-dairy', 337], ['Cola', 'cat-beverages', 2918], ['Oil', 'cat-grocery', 3950],
    ['Ration', 'cat-grocery', 3270], ['Bhaji', 'cat-vegetables', 520], ['Gas', 'cat-fuel', 2780],
    ['Mutton', 'cat-meat', 2100], ['Lollipop', 'cat-sweets', 4000],
  ]],
  ['2026-11-06', 24262, [
    ['Maida', 'cat-grocery', 1825], ['Atta', 'cat-grocery', 1850], ['Chinese', 'cat-grocery', 3675],
    ['Paneer', 'cat-dairy', 400], ['Curd', 'cat-dairy', 1000], ['Gas', 'cat-fuel', 2780],
    ['Bhaji', 'cat-vegetables', 100], ['Ration', 'cat-grocery', 2790], ['Bhaji', 'cat-vegetables', 600],
    ['Pav', 'cat-bakery', 1535],
  ]],
  ['2026-11-07', 33079, [
    ['Rice', 'cat-grocery', 5380], ['Masala', 'cat-grocery', 531], ['Pani', 'cat-beverages', 300],
    ['Pani', 'cat-beverages', 1500], ['Ration', 'cat-grocery', 3050], ['Saraf', 'cat-packaging', 90],
    ['Onion', 'cat-vegetables', 5552], ['Oil', 'cat-grocery', 46900], ['Bhaji', 'cat-vegetables', 455],
    ['Pav', 'cat-bakery', 1425],
  ]],
  ['2026-11-08', 28705, [
    ['Gulab Jamun', 'cat-sweets', 730], ['Coal', 'cat-fuel', 2211], ['Curd', 'cat-dairy', 155],
    ['Garash', 'cat-grocery', 70], ['Pav', 'cat-bakery', 1368], ['Ration', 'cat-grocery', 4240],
    ['Bhaji', 'cat-vegetables', 420], ['Pani', 'cat-beverages', 2970], ['Thaili', 'cat-packaging', 145],
  ]],
  ['2026-11-09', 22685, [
    ['Pani', 'cat-beverages', 300], ['Gas', 'cat-fuel', 8340], ['Cola', 'cat-beverages', 4680],
    ['Pav', 'cat-bakery', 1261], ['Paneer', 'cat-dairy', 438], ['Bhaji', 'cat-vegetables', 1185],
  ]],
  ['2026-11-10', 29115, [
    ['Gas', 'cat-fuel', 5560], ['Pani', 'cat-beverages', 300], ['Pepper', 'cat-grocery', 80],
    ['Chinese', 'cat-grocery', 1815], ['Pani', 'cat-beverages', 1845], ['Ration', 'cat-grocery', 1990],
    ['Pav', 'cat-bakery', 1233], ['Bhaji', 'cat-vegetables', 485],
  ]],
  ['2026-11-11', 26394, [
    ['Pani', 'cat-beverages', 880], ['Gulab Jamun', 'cat-sweets', 720], ['Pav', 'cat-bakery', 1737],
    ['Ration', 'cat-grocery', 4590], ['Onion', 'cat-vegetables', 5816], ['Bhaji', 'cat-vegetables', 650],
  ]],
  ['2026-11-12', 26184, [
    ['Mutton', 'cat-meat', 560], ['Gas', 'cat-fuel', 2780], ['Pani', 'cat-beverages', 300],
    ['Chinese', 'cat-grocery', 720], ['Ration', 'cat-grocery', 570],
  ]],
  ['2026-11-13', 25818, [
    ['Mutton', 'cat-meat', 1300], ['Thaili', 'cat-packaging', 110], ['Pani', 'cat-beverages', 3050],
    ['Pav', 'cat-bakery', 1689], ['Mutton', 'cat-meat', 1680], ['Butter', 'cat-dairy', 105],
    ['Paneer', 'cat-dairy', 240], ['Ration', 'cat-grocery', 2670], ['Chicken', 'cat-meat', 17945],
    ['Bhaji', 'cat-vegetables', 740],
  ]],
  ['2026-11-14', 18723, [
    ['Gas', 'cat-fuel', 2780], ['Curd', 'cat-dairy', 42], ['Pav', 'cat-bakery', 1470],
    ['Onion', 'cat-vegetables', 4278], ['Pani', 'cat-beverages', 1575], ['Ration', 'cat-grocery', 3030],
    ['Bhaji', 'cat-vegetables', 660],
  ]],
  ['2026-11-15', 25622, [
    ['Milk', 'cat-dairy', 33], ['Pav', 'cat-bakery', 1297], ['Gas', 'cat-fuel', 2780],
    ['Gulab Jamun', 'cat-sweets', 560], ['Bhaji', 'cat-vegetables', 330],
  ]],
  ['2026-11-16', 29856, [
    ['Cola', 'cat-beverages', 3999], ['Pepper', 'cat-grocery', 80], ['Pani', 'cat-beverages', 2270],
    ['Onion', 'cat-vegetables', 735], ['Bhaji', 'cat-vegetables', 550], ['Ration', 'cat-grocery', 3500],
    ['Gas', 'cat-fuel', 2780], ['Pav', 'cat-bakery', 1241],
  ]],
  ['2026-11-17', 19920, [
    ['Onion', 'cat-vegetables', 2300], ['Bhaji', 'cat-vegetables', 330], ['Pani', 'cat-beverages', 600],
    ['Towel', 'cat-packaging', 20], ['Pav', 'cat-bakery', 1301], ['Coal', 'cat-fuel', 1716],
  ]],
  ['2026-11-18', 20097, [
    ['Masala', 'cat-grocery', 1307], ['Red Bull', 'cat-beverages', 2360], ['Pani', 'cat-beverages', 985],
    ['Gas', 'cat-fuel', 2780], ['Pav', 'cat-bakery', 1291], ['Pepper', 'cat-grocery', 212],
    ['Bhaji', 'cat-vegetables', 390], ['Ration', 'cat-grocery', 5620],
  ]],
  ['2026-11-19', 19057, [
    ['Onion', 'cat-vegetables', 2088], ['Pav', 'cat-bakery', 1598], ['Cola', 'cat-beverages', 1032],
    ['Lassi', 'cat-dairy', 877], ['Gulab Jamun', 'cat-sweets', 560], ['Gas', 'cat-fuel', 2780],
    ['Chinese', 'cat-grocery', 960], ['Misc', 'cat-grocery', 40], ['Ration', 'cat-grocery', 380],
    ['Bhaji', 'cat-vegetables', 555],
  ]],
  ['2026-11-20', 25850, [
    ['Gas', 'cat-fuel', 2780], ['Pav', 'cat-bakery', 1218], ['Ration', 'cat-grocery', 4590],
    ['Masala', 'cat-grocery', 910], ['Chicken', 'cat-meat', 340], ['Paneer', 'cat-dairy', 200],
    ['Bhaji', 'cat-vegetables', 445], ['Milk', 'cat-dairy', 33],
  ]],
  ['2026-11-21', 20194, [
    ['Onion', 'cat-vegetables', 5980], ['Gas', 'cat-fuel', 2780], ['Pav', 'cat-bakery', 1114],
    ['Chinese', 'cat-grocery', 660], ['Pepper', 'cat-grocery', 80], ['Ration', 'cat-grocery', 190],
    ['Bhaji', 'cat-vegetables', 325], ['Chicken', 'cat-meat', 19675],
  ]],
  ['2026-11-22', 27403, [
    ['Lollipop', 'cat-sweets', 800], ['Rice', 'cat-grocery', 1500], ['Pav', 'cat-bakery', 1029],
    ['Ration', 'cat-grocery', 3230], ['Bhaji', 'cat-vegetables', 350],
  ]],
  ['2026-11-23', 21112, [
    ['Bhaji', 'cat-vegetables', 275], ['Gas', 'cat-fuel', 2780], ['Cold drink', 'cat-beverages', 1761],
    ['Tissue', 'cat-packaging', 990], ['Lollipop', 'cat-sweets', 840], ['Ration', 'cat-grocery', 240],
    ['Gulab Jamun', 'cat-sweets', 730], ['Siddhi', 'cat-grocery', 2057], ['Pani', 'cat-beverages', 2735],
    ['Pav', 'cat-bakery', 1135],
  ]],
  ['2026-11-24', 20078, [
    ['Gas', 'cat-fuel', 2780], ['Pani', 'cat-beverages', 600], ['Onion', 'cat-vegetables', 4400],
    ['Ration', 'cat-grocery', 2670], ['Paneer', 'cat-dairy', 425], ['Maida', 'cat-grocery', 1825],
    ['Coal', 'cat-fuel', 1575], ['Curd', 'cat-dairy', 360], ['Pav', 'cat-bakery', 1441],
    ['Bhaji', 'cat-vegetables', 350],
  ]],
  ['2026-11-25', 22000, [
    ['P.bag', 'cat-packaging', 530], ['Keema', 'cat-meat', 80], ['Ration', 'cat-grocery', 1420],
    ['Pav', 'cat-bakery', 1235], ['Gas', 'cat-fuel', 2780], ['Pani', 'cat-beverages', 1310],
    ['Coal & Bhaji', 'cat-vegetables', 635],
  ]],
  ['2026-11-26', 24392, [
    ['Cold drink', 'cat-beverages', 2648], ['Ration', 'cat-grocery', 2780], ['Chaas', 'cat-dairy', 337],
    ['Maida', 'cat-grocery', 1750], ['Siddhi', 'cat-grocery', 240], ['Pani', 'cat-beverages', 985],
    ['Gulab Jamun', 'cat-sweets', 280], ['Bhaji', 'cat-vegetables', 535],
  ]],
  ['2026-11-27', 22178, [
    ['Moong Dal', 'cat-grocery', 2430], ['Container', 'cat-packaging', 2792], ['Haldi', 'cat-grocery', 500],
    ['Coal', 'cat-fuel', 1749], ['Pav', 'cat-bakery', 1648], ['Bhaji', 'cat-vegetables', 365],
    ['Pani', 'cat-beverages', 2090], ['Gas', 'cat-fuel', 2780], ['Mutton', 'cat-meat', 6000],
  ]],
  ['2026-11-28', 28439, [
    ['Curd', 'cat-dairy', 390], ['Rice', 'cat-grocery', 1500], ['Mutton', 'cat-meat', 560],
    ['Pav', 'cat-bakery', 1363], ['Gulab Jamun', 'cat-sweets', 280], ['Pani', 'cat-beverages', 1405],
    ['Gas', 'cat-fuel', 2780], ['Ration', 'cat-grocery', 2670], ['Bhaji', 'cat-vegetables', 345],
    ['Bread', 'cat-bakery', 155],
  ]],
  ['2026-11-29', 27219, [
    ['Maida', 'cat-grocery', 1920], ['Onion', 'cat-vegetables', 810], ['Mayo', 'cat-grocery', 400],
    ['Gas', 'cat-fuel', 2780], ['Pav', 'cat-bakery', 1381], ['Bhaji', 'cat-vegetables', 375],
    ['Gulab Jamun', 'cat-sweets', 450], ['Bhaji', 'cat-vegetables', 130], ['Chinese', 'cat-grocery', 2488],
  ]],
  ['2026-11-30', 28841, [
    ['Pani', 'cat-beverages', 1250], ['Pav', 'cat-bakery', 1539], ['Gas', 'cat-fuel', 2780],
    ['Cola', 'cat-beverages', 3861], ['Bhaji', 'cat-vegetables', 335], ['Ration', 'cat-grocery', 2670],
    ['Curd', 'cat-dairy', 500], ['Chicken', 'cat-meat', 21443],
  ]],
  // December 1 to 5
  ['2026-12-01', 23322, [
    ['Coal', 'cat-fuel', 1650], ['Pani', 'cat-beverages', 1435], ['Pav', 'cat-bakery', 1024],
    ['Ration', 'cat-grocery', 3410], ['Gulab Jamun', 'cat-sweets', 280], ['Milk', 'cat-dairy', 200],
    ['Bhaji', 'cat-vegetables', 460],
  ]],
  ['2026-12-02', 24051, [
    ['Pani', 'cat-beverages', 940], ['Pav', 'cat-bakery', 1409], ['Bhaji', 'cat-vegetables', 240],
    ['Ration', 'cat-grocery', 560], ['Besan', 'cat-grocery', 3055], ['Maida', 'cat-grocery', 1825],
    ['Keema', 'cat-meat', 160], ['Gas', 'cat-fuel', 2800], ['Towel', 'cat-packaging', 40],
    ['Butter', 'cat-dairy', 105],
  ]],
  ['2026-12-03', 21780, [
    ['Pav', 'cat-bakery', 1166], ['Onion', 'cat-vegetables', 6050], ['Ration', 'cat-grocery', 3270],
    ['Gas', 'cat-fuel', 2800], ['Cola', 'cat-beverages', 1664], ['Tissue', 'cat-packaging', 540],
    ['Masala', 'cat-grocery', 1550], ['Coal', 'cat-fuel', 1452], ['Dalda', 'cat-grocery', 100],
    ['Bhaji', 'cat-vegetables', 710], ['Mutton', 'cat-meat', 2240],
  ]],
  ['2026-12-04', 26515, [
    ['Ration', 'cat-grocery', 170], ['Curd', 'cat-dairy', 180], ['Oil', 'cat-grocery', 23650],
    ['Container', 'cat-packaging', 505], ['Gas', 'cat-fuel', 2800], ['Pani', 'cat-beverages', 2360],
    ['Pav', 'cat-bakery', 1618], ['Bhaji', 'cat-vegetables', 340],
  ]],
  ['2026-12-05', 26006, [
    ['Ration', 'cat-grocery', 5140], ['Maida', 'cat-grocery', 1825], ['Ration', 'cat-grocery', 3215],
    ['Gulab Jamun', 'cat-sweets', 730], ['Pani', 'cat-beverages', 600], ['Pav', 'cat-bakery', 1199],
  ]],
];

export async function importNovDecNotebookData() {
  const now = Date.now();
  let daysImported = 0;
  let expensesImported = 0;

  for (const [dateStr, salesRupees, rows] of NOTEBOOK_DAYS) {
    const monthKey = dateStr.slice(0, 7);
    const totalSale = Math.round(salesRupees * 100);
    const saleDoc = {
      monthKey,
      cash: totalSale,
      upi: 0,
      card: 0,
      totalSale,
      cashCounted: null,
      note: 'Imported from notebook',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const expDocs = rows.map(([itemName, categoryId, amtRupees], idx) => {
      const amount = Math.round(amtRupees * 100);
      return {
        id: `imp-${dateStr}-${String(idx + 1).padStart(2, '0')}`,
        data: {
          date: dateStr,
          monthKey,
          itemId: `item-${itemName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
          itemName,
          categoryId,
          amount,
          quantity: null,
          unit: '',
          partyId: null,
          paymentStatus: 'PAID',
          paidAtEntry: amount,
          note: 'Imported from notebook',
          createdAt: now + idx,
          updatedAt: now,
          deletedAt: null,
        },
      };
    });

    const summary = computeDaySummary(
      dateStr,
      expDocs.map((e) => ({ id: e.id, ...e.data })),
      { id: dateStr, ...saleDoc },
      []
    );

    // Chunk expenses into batches of 8 to respect Firestore Rules get() limits
    for (let i = 0; i < expDocs.length; i += 8) {
      const chunk = expDocs.slice(i, i + 8);
      const batch = writeBatch(db);
      for (const e of chunk) {
        batch.set(doc(db, 'expenses', e.id), e.data);
        expensesImported++;
      }
      if (i === 0) {
        batch.set(doc(db, 'dailySales', dateStr), saleDoc);
        batch.set(doc(db, 'dailySummaries', dateStr), summary);
      }
      await batch.commit();
    }
    daysImported++;
  }

  const updated = await saveAppSettings({ firstEntryMonth: '2026-11' });
  setState({ settings: updated });

  return { daysImported, expensesImported };
}
