import { collection, getDocs, onSnapshot, orderBy, query } from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebase';
import { TREES_COLLECTION } from './treeService';

export const WISHES_SUBCOLLECTION = 'wishes';

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

/**
 * Fetches wishes for trees/{treeId}/wishes.
 * Note: Firestore rules restrict reads to owner/members and enforce Dec 25 unlock
 * via request.time for non-senders; Cloud Functions are recommended for returning
 * masked wish metadata prior to December 25.
 */
export async function getTreeWishes(treeId) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, WISHES_SUBCOLLECTION);
  const q = query(colRef, orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeToTreeWishes(treeId, onData, onError) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, WISHES_SUBCOLLECTION);
  const q = query(colRef, orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData?.(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    (error) => {
      onError?.(error);
    }
  );
}
