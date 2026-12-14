import { getPublicLeaderboardOrnaments } from '../../../services/firebase/ornamentService';

const ornamentsCache = new Map();
const inflightRequests = new Map();

export function sanitizePublicDecorations(items = []) {
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      item.status !== 'deleted' &&
      (item.catalogId || item.decorationType || item.shape)
  );
}

export function getCachedPublicOrnaments(treeId) {
  if (!treeId) return null;
  return ornamentsCache.get(treeId) || null;
}

export async function loadPublicOrnamentsCached(treeId, { limitCount = 500 } = {}) {
  if (!treeId) return [];
  if (ornamentsCache.has(treeId)) {
    return ornamentsCache.get(treeId);
  }
  if (inflightRequests.has(treeId)) {
    return inflightRequests.get(treeId);
  }

  const request = getPublicLeaderboardOrnaments(treeId, { limitCount })
    .then((items) => {
      const safeItems = sanitizePublicDecorations(items);
      ornamentsCache.set(treeId, safeItems);
      return safeItems;
    })
    .finally(() => {
      inflightRequests.delete(treeId);
    });

  inflightRequests.set(treeId, request);
  return request;
}
