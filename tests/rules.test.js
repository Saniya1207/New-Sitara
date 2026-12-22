import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  collection,
} from 'firebase/firestore';

const ADMIN_UID = 'admin-test-uid';
const OTHER_UID = 'other-user-uid';

const rulesText = fs
  .readFileSync('firestore.rules', 'utf8')
  .replace(/request\.auth\.uid == '[^']+'/, `request.auth.uid == '${ADMIN_UID}'`);

let testEnv;

test.before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'newsitara-khata-test',
    firestore: {
      rules: rulesText,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

test.after(async () => {
  if (testEnv) await testEnv.cleanup();
});

test.beforeEach(async () => {
  await testEnv.clearFirestore();
});

test('Unauthenticated and non-admin users are refused', async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const otherDb = testEnv.authenticatedContext(OTHER_UID).firestore();

  await assertFails(getDoc(doc(unauthDb, 'items', 'item-1')));
  await assertFails(setDoc(doc(unauthDb, 'items', 'item-1'), { name: 'Gas' }));
  await assertFails(getDoc(doc(otherDb, 'items', 'item-1')));
  await assertFails(setDoc(doc(otherDb, 'expenses', 'exp-1'), {
    monthKey: '2026-12',
    amount: 1000,
    paidAtEntry: 1000,
  }));
});

test('Negative amount, negative totalSale, and paidAtEntry > amount are refused', async () => {
  const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();

  await assertFails(setDoc(doc(adminDb, 'expenses', 'e1'), {
    monthKey: '2026-12',
    amount: -100,
    paidAtEntry: 0,
  }));

  await assertFails(setDoc(doc(adminDb, 'expenses', 'e2'), {
    monthKey: '2026-12',
    amount: 1000,
    paidAtEntry: 1500,
  }));

  await assertFails(setDoc(doc(adminDb, 'dailySales', '2026-12-01'), {
    monthKey: '2026-12',
    totalSale: -500,
  }));
});

test('Write into a locked month and moving a record into a locked month are refused', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'monthClosures', '2026-11'), { locked: true });
    await setDoc(doc(db, 'expenses', 'exp-open'), {
      date: '2026-12-01',
      monthKey: '2026-12',
      amount: 5000,
      paidAtEntry: 5000,
    });
  });

  const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();

  // Direct write into locked month 2026-11 fails
  await assertFails(setDoc(doc(adminDb, 'expenses', 'e-locked'), {
    date: '2026-11-15',
    monthKey: '2026-11',
    amount: 5000,
    paidAtEntry: 5000,
  }));

  // Moving open record into locked month fails
  await assertFails(updateDoc(doc(adminDb, 'expenses', 'exp-open'), {
    date: '2026-11-20',
    monthKey: '2026-11',
  }));
});

test('Hard delete is refused on all collections', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'expenses', 'e1'), { monthKey: '2026-12', amount: 100, paidAtEntry: 100 });
    await setDoc(doc(db, 'items', 'i1'), { name: 'Gas' });
    await setDoc(doc(db, 'auditLog', 'a1'), { entity: 'items', action: 'CREATE', at: 1 });
  });

  const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
  await assertFails(deleteDoc(doc(adminDb, 'expenses', 'e1')));
  await assertFails(deleteDoc(doc(adminDb, 'items', 'i1')));
  await assertFails(deleteDoc(doc(adminDb, 'auditLog', 'a1')));
});

test('Batched write of 8 expense rows + dailySummary + auditLog succeeds in open month', async () => {
  const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
  const batch = writeBatch(adminDb);

  for (let i = 0; i < 8; i++) {
    batch.set(doc(collection(adminDb, 'expenses')), {
      date: '2026-12-08',
      monthKey: '2026-12',
      itemName: `Item ${i}`,
      amount: 10000,
      paidAtEntry: 10000,
    });
  }
  batch.set(doc(adminDb, 'dailySummaries', '2026-12-08'), {
    monthKey: '2026-12',
    salesReceived: 0,
    expensesPaid: 80000,
  });
  batch.set(doc(collection(adminDb, 'auditLog')), {
    entity: 'expenses',
    entityId: '2026-12-08',
    action: 'BATCH_CREATE',
    at: Date.now(),
  });

  await assertSucceeds(batch.commit());
});

test('Public menu/main is readable by anyone, writable only by admin', async () => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'menu', 'main'), { updatedAt: 1, categories: [] });
  });

  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const otherDb = testEnv.authenticatedContext(OTHER_UID).firestore();
  const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();

  await assertSucceeds(getDoc(doc(unauthDb, 'menu', 'main')));
  await assertFails(setDoc(doc(unauthDb, 'menu', 'main'), { updatedAt: 2 }));
  await assertFails(setDoc(doc(otherDb, 'menu', 'main'), { updatedAt: 2 }));
  await assertSucceeds(setDoc(doc(adminDb, 'menu', 'main'), { updatedAt: 2, categories: [] }));
});
