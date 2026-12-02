import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebase';

export const NOTIFICATIONS_COLLECTION = 'notifications';

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

export async function getUserNotifications(uid) {
  assertDbReady();
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }

  const colRef = collection(firestoreDb, NOTIFICATIONS_COLLECTION);
  const q = query(
    colRef,
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeToUserNotifications(uid, onData, onError) {
  if (!isFirebaseConfigured || !firestoreDb || !uid) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, NOTIFICATIONS_COLLECTION);
  const q = query(
    colRef,
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc')
  );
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

export async function markNotificationAsRead(notificationId) {
  assertDbReady();
  if (!notificationId || typeof notificationId !== 'string') {
    throw new Error('Notification ID is required.');
  }
  const ref = doc(firestoreDb, NOTIFICATIONS_COLLECTION, notificationId);
  await updateDoc(ref, {
    read: true,
    readAt: serverTimestamp(),
  });
  return true;
}
