import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebase';
import { TREES_COLLECTION } from './treeService';

export const ORNAMENTS_SUBCOLLECTION = 'ornaments';

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

function serializeOrnamentDoc(id, data) {
  return {
    ...data,
    id,
    createdAt:
      typeof data.createdAt?.toDate === 'function'
        ? data.createdAt.toDate().toISOString()
        : data.createdAt || null,
    updatedAt:
      typeof data.updatedAt?.toDate === 'function'
        ? data.updatedAt.toDate().toISOString()
        : data.updatedAt || null,
  };
}

/**
 * Reads ornaments for trees/{treeId}/ornaments.
 * Note: Shared-tree ornament writes enforcing 1-per-participant & max-5-per-type
 * must be executed through trusted Cloud Functions / server validation.
 */
export async function getTreeOrnaments(treeId) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, ORNAMENTS_SUBCOLLECTION);
  const q = query(colRef, orderBy('createdAt', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => serializeOrnamentDoc(d.id, d.data()));
}

/**
 * Atomically synchronizes personal tree ornaments to trees/{treeId}/ornaments
 * using a Firestore writeBatch (upserts current items, deletes removed items).
 */
export async function syncPersonalTreeOrnaments(treeId, items = []) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, ORNAMENTS_SUBCOLLECTION);
  const existingSnap = await getDocs(colRef);
  const existingIds = new Set(existingSnap.docs.map((d) => d.id));
  const nextIds = new Set();

  const batch = writeBatch(firestoreDb);

  for (const item of items) {
    if (!item?.id) continue;
    nextIds.add(item.id);
    const ref = doc(colRef, item.id);
    batch.set(
      ref,
      {
        id: item.id,
        treeId,
        catalogId: item.catalogId || item.shape || 'classic-bauble',
        shape: item.shape || 'bauble',
        category: item.category || 'balls',
        name: item.name || 'Ornament',
        color: item.color || '#D92626',
        position: Array.isArray(item.position) ? item.position : [0, 1.5, 0.8],
        rotation: Array.isArray(item.rotation) ? item.rotation : [0, 0, 0],
        scale: typeof item.scale === 'number' ? item.scale : 0.16,
        metalness: typeof item.metalness === 'number' ? item.metalness : 0.45,
        roughness: typeof item.roughness === 'number' ? item.roughness : 0.25,
        createdAt: existingIds.has(item.id)
          ? item.createdAt || serverTimestamp()
          : serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  for (const oldDoc of existingSnap.docs) {
    if (!nextIds.has(oldDoc.id)) {
      batch.delete(oldDoc.ref);
    }
  }

  await batch.commit();
  return items.length;
}

export function subscribeToTreeOrnaments(treeId, onData, onError) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, ORNAMENTS_SUBCOLLECTION);
  const q = query(colRef, orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData?.(snap.docs.map((d) => serializeOrnamentDoc(d.id, d.data())));
    },
    (error) => {
      onError?.(error);
    }
  );
}
