/**
 * Starting categories, notebook purchase items (PRD §8 + notebook pages), and fixed cost types.
 * Idempotent: safe to run multiple times without creating duplicates.
 */
import {
  collection,
  getDocs,
  doc,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { db } from './firebase.js';

export const SEED_CATEGORIES = [
  { id: 'cat-grocery', name: 'Grocery and dry goods', kind: 'EXPENSE', sortOrder: 1 },
  { id: 'cat-vegetables', name: 'Vegetables', kind: 'EXPENSE', sortOrder: 2 },
  { id: 'cat-dairy', name: 'Dairy', kind: 'EXPENSE', sortOrder: 3 },
  { id: 'cat-meat', name: 'Meat', kind: 'EXPENSE', sortOrder: 4 },
  { id: 'cat-beverages', name: 'Beverages', kind: 'EXPENSE', sortOrder: 5 },
  { id: 'cat-sweets', name: 'Sweets and snacks', kind: 'EXPENSE', sortOrder: 6 },
  { id: 'cat-bakery', name: 'Bakery', kind: 'EXPENSE', sortOrder: 7 },
  { id: 'cat-fuel', name: 'Fuel', kind: 'EXPENSE', sortOrder: 8 },
  { id: 'cat-packaging', name: 'Packaging and supplies', kind: 'EXPENSE', sortOrder: 9 },
  { id: 'cat-salary-fixed', name: 'Salary and fixed costs', kind: 'FIXED', sortOrder: 10 },
];

export const SEED_ITEMS = [
  // Grocery and dry goods
  { name: 'Ration', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: ['Baniya'] },
  { name: 'Rice', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: ['Chaol'] },
  { name: 'Atta', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: ['Aata'] },
  { name: 'Maida', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: [] },
  { name: 'Besan', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: [] },
  { name: 'Sugar', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: ['Chini'] },
  { name: 'Dal', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: [] },
  { name: 'Moong Dal', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: ['M.dal'] },
  { name: 'Oil', categoryId: 'cat-grocery', defaultUnit: 'Ltr', aliases: [] },
  { name: 'Dalda', categoryId: 'cat-grocery', defaultUnit: 'Kg', aliases: [] },
  { name: 'Masala', categoryId: 'cat-grocery', defaultUnit: 'Pkt', aliases: [] },
  { name: 'Dhaniya Powder', categoryId: 'cat-grocery', defaultUnit: 'Pkt', aliases: ['Dhaniya'] },
  { name: 'Haldi', categoryId: 'cat-grocery', defaultUnit: 'Pkt', aliases: [] },
  { name: 'Pepper', categoryId: 'cat-grocery', defaultUnit: 'Pkt', aliases: ['Pepar'] },
  { name: 'Mayo', categoryId: 'cat-grocery', defaultUnit: 'Pkt', aliases: [] },
  { name: 'Garash', categoryId: 'cat-grocery', defaultUnit: '', aliases: [] },
  { name: 'Siddhi', categoryId: 'cat-grocery', defaultUnit: '', aliases: [] },
  { name: 'Chinese', categoryId: 'cat-grocery', defaultUnit: '', aliases: ['Chinij', 'Chainij'] },

  // Vegetables
  { name: 'Onion', categoryId: 'cat-vegetables', defaultUnit: 'Kg', aliases: ['Kanda'] },
  { name: 'Garlic', categoryId: 'cat-vegetables', defaultUnit: 'Kg', aliases: ['Lasan'] },
  { name: 'Lemon', categoryId: 'cat-vegetables', defaultUnit: 'Nos', aliases: [] },
  { name: 'Bhaji', categoryId: 'cat-vegetables', defaultUnit: 'Kg', aliases: ['Vegetables', 'Vagi', 'Vag'] },

  // Dairy
  { name: 'Paneer', categoryId: 'cat-dairy', defaultUnit: 'Kg', aliases: ['Panir'] },
  { name: 'Curd', categoryId: 'cat-dairy', defaultUnit: 'Kg', aliases: ['Dahi', 'Dhahi'] },
  { name: 'Milk', categoryId: 'cat-dairy', defaultUnit: 'Ltr', aliases: ['Dud'] },
  { name: 'Lassi', categoryId: 'cat-dairy', defaultUnit: 'Nos', aliases: [] },
  { name: 'Chaas', categoryId: 'cat-dairy', defaultUnit: 'Nos', aliases: ['Chas', 'CHASS'] },
  { name: 'Butter', categoryId: 'cat-dairy', defaultUnit: 'Pkt', aliases: ['Bater'] },
  { name: 'Cheese', categoryId: 'cat-dairy', defaultUnit: 'Pkt', aliases: [] },

  // Meat
  { name: 'Chicken', categoryId: 'cat-meat', defaultUnit: 'Kg', aliases: ['Chiken', 'Chikken'] },
  { name: 'Mutton', categoryId: 'cat-meat', defaultUnit: 'Kg', aliases: ['Matan', 'Motan'] },
  { name: 'Keema', categoryId: 'cat-meat', defaultUnit: 'Kg', aliases: [] },

  // Beverages
  { name: 'Pani', categoryId: 'cat-beverages', defaultUnit: 'Nos', aliases: ['Water'] },
  { name: 'Cola', categoryId: 'cat-beverages', defaultUnit: 'Nos', aliases: ['Cala'] },
  { name: 'Cold drink', categoryId: 'cat-beverages', defaultUnit: 'Nos', aliases: ['Coldring', 'Coldrink'] },
  { name: 'Jira Soda', categoryId: 'cat-beverages', defaultUnit: 'Nos', aliases: ['Jirasoda'] },
  { name: 'Red Bull', categoryId: 'cat-beverages', defaultUnit: 'Nos', aliases: ['Redbol'] },

  // Sweets and snacks
  { name: 'Gulab Jamun', categoryId: 'cat-sweets', defaultUnit: 'Kg', aliases: ['G.Jamun'] },
  { name: 'Lollipop', categoryId: 'cat-sweets', defaultUnit: 'Pkt', aliases: ['Lollypop', 'LolliPop'] },

  // Bakery
  { name: 'Pav', categoryId: 'cat-bakery', defaultUnit: 'Nos', aliases: [] },
  { name: 'Bread', categoryId: 'cat-bakery', defaultUnit: 'Pkt', aliases: [] },

  // Fuel
  { name: 'Gas', categoryId: 'cat-fuel', defaultUnit: 'Cyl', aliases: [] },
  { name: 'Coal', categoryId: 'cat-fuel', defaultUnit: 'Kg', aliases: ['Koyala', 'Koila'] },

  // Packaging and supplies
  { name: 'Thaili', categoryId: 'cat-packaging', defaultUnit: 'Pkt', aliases: ['poly bags'] },
  { name: 'P.bag', categoryId: 'cat-packaging', defaultUnit: 'Pkt', aliases: [] },
  { name: 'Tissue', categoryId: 'cat-packaging', defaultUnit: 'Pkt', aliases: [] },
  { name: 'Towel', categoryId: 'cat-packaging', defaultUnit: 'Nos', aliases: ['towol'] },
  { name: 'Container', categoryId: 'cat-packaging', defaultUnit: 'Pkt', aliases: ['countener'] },
  { name: 'Saraf', categoryId: 'cat-packaging', defaultUnit: 'Pkt', aliases: [] },

  // Salary and fixed costs
  { name: 'Salary', categoryId: 'cat-salary-fixed', defaultUnit: '', aliases: [] },
  { name: 'Advance', categoryId: 'cat-salary-fixed', defaultUnit: '', aliases: [] },
  { name: 'Rent', categoryId: 'cat-salary-fixed', defaultUnit: '', aliases: [] },
  { name: 'Electricity', categoryId: 'cat-salary-fixed', defaultUnit: '', aliases: [] },
  { name: 'Water bill', categoryId: 'cat-salary-fixed', defaultUnit: '', aliases: [] },
  { name: 'Internet', categoryId: 'cat-salary-fixed', defaultUnit: '', aliases: [] },
];

export const SEED_FIXED_COST_TYPES = [
  { id: 'fct-rent', name: 'Rent', defaultAmount: 0, isRecurring: true },
  { id: 'fct-electricity', name: 'Electricity (light bill)', defaultAmount: 0, isRecurring: true },
  { id: 'fct-water', name: 'Water', defaultAmount: 0, isRecurring: true },
  { id: 'fct-internet', name: 'Internet', defaultAmount: 0, isRecurring: true },
  { id: 'fct-licence', name: 'Licence', defaultAmount: 0, isRecurring: false },
  { id: 'fct-repairs', name: 'Repairs', defaultAmount: 0, isRecurring: false },
  { id: 'fct-other', name: 'Other', defaultAmount: 0, isRecurring: false },
];

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Idempotently seeds notebook categories, items, and fixedCostTypes.
 * Also soft-deletes any previously seeded menu-only categories/items (cat-menu-*).
 */
export async function loadStartingItems() {
  const now = Date.now();
  const [catSnap, itemSnap, fctSnap] = await Promise.all([
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'items')),
    getDocs(collection(db, 'fixedCostTypes')),
  ]);

  const existingCatNames = new Set(
    catSnap.docs.filter((d) => !d.data().deletedAt).map((d) => (d.data().name || '').toLowerCase())
  );
  const existingItemNames = new Set(
    itemSnap.docs.filter((d) => !d.data().deletedAt).map((d) => (d.data().name || '').toLowerCase())
  );
  const existingFctNames = new Set(
    fctSnap.docs.filter((d) => !d.data().deletedAt).map((d) => (d.data().name || '').toLowerCase())
  );

  const batch = writeBatch(db);
  let categoriesAdded = 0;
  let itemsAdded = 0;
  let fixedTypesAdded = 0;
  let ops = 0;

  // Soft-delete any menu-only categories/items if previously loaded
  for (const d of catSnap.docs) {
    if (d.id.startsWith('cat-menu-') && !d.data().deletedAt) {
      batch.update(d.ref, { deletedAt: now, isActive: false, updatedAt: now });
      ops++;
    }
  }
  for (const d of itemSnap.docs) {
    if ((d.data().categoryId || '').startsWith('cat-menu-') && !d.data().deletedAt) {
      batch.update(d.ref, { deletedAt: now, isActive: false, updatedAt: now });
      ops++;
    }
  }

  for (const c of SEED_CATEGORIES) {
    if (!existingCatNames.has(c.name.toLowerCase())) {
      batch.set(doc(db, 'categories', c.id), {
        name: c.name,
        kind: c.kind,
        sortOrder: c.sortOrder,
        isActive: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      categoriesAdded++;
      ops++;
    }
  }

  for (const it of SEED_ITEMS) {
    if (!existingItemNames.has(it.name.toLowerCase())) {
      const id = `item-${slugify(it.name)}`;
      batch.set(doc(db, 'items', id), {
        name: it.name,
        categoryId: it.categoryId,
        defaultUnit: it.defaultUnit,
        aliases: it.aliases,
        isActive: true,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      itemsAdded++;
      ops++;
    }
  }

  for (const fct of SEED_FIXED_COST_TYPES) {
    if (!existingFctNames.has(fct.name.toLowerCase())) {
      batch.set(doc(db, 'fixedCostTypes', fct.id), {
        name: fct.name,
        defaultAmount: fct.defaultAmount,
        isRecurring: fct.isRecurring,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      fixedTypesAdded++;
      ops++;
    }
  }

  if (ops > 0) {
    await batch.commit();
  }
  return { categoriesAdded, itemsAdded, fixedTypesAdded };
}
