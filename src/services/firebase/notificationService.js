import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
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

export async function getUserNotifications(uid, { limitCount = 50, startAfterDoc = null } = {}) {
  assertDbReady();
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }

  const colRef = collection(firestoreDb, NOTIFICATIONS_COLLECTION);
  const q = query(
    colRef,
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc'),
    ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export function subscribeToUserNotifications(uid, onData, onError, { limitCount = 50 } = {}) {
  if (!isFirebaseConfigured || !firestoreDb || !uid) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, NOTIFICATIONS_COLLECTION);
  const q = query(
    colRef,
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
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

export const NOTIFICATION_TRIGGER_CONTRACTS = {
  inviteCreated: {
    type: 'invite_created',
    serverTriggered: true,
    dedupePattern: 'invite_created:{inviteId}',
  },
  inviteAccepted: {
    type: 'invite_accepted',
    serverTriggered: true,
    dedupePattern: 'invite_accepted:{treeId}:{actorId}',
  },
  inviteDeclined: {
    type: 'invite_declined',
    serverTriggered: true,
    dedupePattern: 'invite_declined:{inviteId}',
  },
  memberJoined: {
    type: 'member_joined',
    serverTriggered: true,
    dedupePattern: 'member_joined:{treeId}:{actorId}',
  },
  memberRemoved: {
    type: 'member_removed',
    serverTriggered: true,
    dedupePattern: 'member_removed:{treeId}:{targetId}',
  },
};

export function buildSharedTreeNotification({
  type,
  recipientId,
  actorId,
  actorName,
  treeId,
  treeName,
  inviteId,
}) {
  const dedupeKey = `${type}:${treeId || inviteId || 'tree'}:${actorId || recipientId}`;
  return {
    id: dedupeKey,
    dedupeKey,
    type,
    recipientId,
    actorId: actorId || null,
    actorName: actorName || 'Friend',
    treeId: treeId || null,
    treeName: treeName || 'Shared Christmas Tree',
    inviteId: inviteId || null,
    read: false,
    createdAt: new Date().toISOString(),
  };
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
