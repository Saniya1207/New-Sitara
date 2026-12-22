/**
 * Menu data loader:
 * 1. Returns localStorage cache immediately if present.
 * 2. Refreshes from Firestore doc menu/main in background (at most once per visit/session).
 * 3. Falls back to ./data/menu.json when offline or if Firestore is unavailable.
 */
import { fetchMenuFromFirestore } from './firebase.js';

const CACHE_KEY = 'ns_menu_cache_v1';
const SESSION_FETCHED_KEY = 'ns_menu_fetched_session_v1';
const LOCAL_FALLBACK_URL = './data/menu.json';

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(data) {
  try {
    if (data && Array.isArray(data.categories)) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchLocalFallback() {
  const res = await fetch(LOCAL_FALLBACK_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Fallback HTTP ${res.status}`);
  return res.json();
}

/**
 * Fill empty photoUrl / description from local data/menu.json when Firestore doc
 * does not yet carry them, while keeping Firestore prices & availability authoritative.
 */
async function mergeLocalMedia(menuData) {
  try {
    const local = await fetchLocalFallback();
    const localMap = new Map();
    for (const cat of local?.categories || []) {
      for (const item of cat?.items || []) {
        localMap.set(item.id, item);
      }
    }
    if (!Array.isArray(menuData.bulkOrders) || menuData.bulkOrders.length === 0) {
      if (Array.isArray(local?.bulkOrders)) {
        menuData.bulkOrders = local.bulkOrders;
      }
    } else if (Array.isArray(local?.bulkOrders)) {
      const localBulkMap = new Map(local.bulkOrders.map((b) => [b.id, b]));
      for (const b of menuData.bulkOrders) {
        const ref = localBulkMap.get(b.id);
        if (ref && !b.photoUrl && ref.photoUrl) b.photoUrl = ref.photoUrl;
      }
    }
    const remoteCatMap = new Map((menuData?.categories || []).map((c) => [c.id, c]));
    for (const localCat of local?.categories || []) {
      const remoteCat = remoteCatMap.get(localCat.id);
      if (!remoteCat) {
        menuData.categories.push(localCat);
      } else {
        remoteCat.order = localCat.order;
        const remoteItemIds = new Set((remoteCat.items || []).map((i) => i.id));
        for (const localItem of localCat.items || []) {
          if (!remoteItemIds.has(localItem.id)) {
            remoteCat.items.push(localItem);
          }
        }
      }
    }
    for (const cat of menuData?.categories || []) {
      for (const item of cat?.items || []) {
        const ref = localMap.get(item.id);
        if (!ref) continue;
        if (!item.photoUrl && ref.photoUrl) item.photoUrl = ref.photoUrl;
        if (!item.description && ref.description) item.description = ref.description;
      }
    }
  } catch {
    // Ignore if offline before local fallback is cached
  }
  return menuData;
}

/**
 * Load menu data with cache-first + background Firestore refresh.
 * @param {(data: object) => void} [onUpdate] Called if background refresh brings newer data.
 */
export async function loadMenuData(onUpdate) {
  const cached = readCache();

  const refreshInBackground = async () => {
    try {
      const fresh = await fetchMenuFromFirestore();
      if (fresh && Array.isArray(fresh.categories)) {
        await mergeLocalMedia(fresh);
        sessionStorage.setItem(SESSION_FETCHED_KEY, '1');
        const isNewer = !cached || (fresh.updatedAt && fresh.updatedAt !== cached.updatedAt);
        writeCache(fresh);
        if (isNewer && typeof onUpdate === 'function') {
          onUpdate(fresh);
        }
        return fresh;
      }
    } catch {
      // Offline or Firestore unavailable; handled by fallback below if no cache
    }
    return null;
  };

  if (cached && Array.isArray(cached.categories)) {
    if (!Array.isArray(cached.bulkOrders) || cached.bulkOrders.length === 0) {
      await mergeLocalMedia(cached);
      writeCache(cached);
    }
    if (!sessionStorage.getItem(SESSION_FETCHED_KEY)) {
      refreshInBackground();
    }
    return cached;
  }

  // No cache yet: try Firestore first, then local /data/menu.json
  const remote = await refreshInBackground();
  if (remote) return remote;

  const fallback = await fetchLocalFallback();
  writeCache(fallback);
  return fallback;
}

/**
 * Find a single dish and its parent category by itemId.
 */
export function findDishById(menuData, itemId) {
  if (!menuData || !Array.isArray(menuData.categories) || !itemId) return null;
  for (const cat of menuData.categories) {
    const items = Array.isArray(cat.items) ? cat.items : [];
    const dish = items.find((item) => item.id === itemId);
    if (dish) {
      return { dish, category: cat };
    }
  }
  return null;
}

/**
 * Current weekday in IST (Asia/Kolkata), e.g. 'wednesday', 'friday', 'sunday'.
 */
export function getIstWeekdayKey() {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      weekday: 'long',
    })
      .format(new Date())
      .toLowerCase();
  } catch {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[new Date().getDay()];
  }
}

/**
 * Returns true if the dish has no special_day restriction or matches today's IST weekday.
 */
export function isDishVisibleToday(item) {
  if (!item || !item.special_day) return true;
  return String(item.special_day).trim().toLowerCase() === getIstWeekdayKey();
}
