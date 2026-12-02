import { collection, getDocs, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebase';

export const INVITATIONS_COLLECTION = 'invitations';

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

/**
 * Fetches invitations addressed to the user's verified email or sent by the user.
 * Note: Accepting an invitation (adding uid to tree.memberIds) should be
 * executed via a trusted Cloud Function so clients cannot self-grant membership.
 */
export async function getUserInvitations(uid, email) {
  assertDbReady();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!uid && !normalizedEmail) {
    throw new Error('Authenticated user UID or email is required.');
  }

  const colRef = collection(firestoreDb, INVITATIONS_COLLECTION);
  const queries = [];
  if (normalizedEmail) {
    queries.push(
      getDocs(
        query(
          colRef,
          where('inviteeEmail', '==', normalizedEmail),
          orderBy('createdAt', 'desc')
        )
      )
    );
  }
  if (uid) {
    queries.push(
      getDocs(
        query(colRef, where('inviterId', '==', uid), orderBy('createdAt', 'desc'))
      )
    );
  }

  const snaps = await Promise.all(queries);
  const byId = new Map();
  snaps.forEach((snap) => {
    snap.forEach((d) => byId.set(d.id, { id: d.id, ...d.data() }));
  });
  return Array.from(byId.values());
}

export function subscribeToUserInvitations(email, onData, onError) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!isFirebaseConfigured || !firestoreDb || !normalizedEmail) {
    onData?.([]);
    return () => {};
  }

  const colRef = collection(firestoreDb, INVITATIONS_COLLECTION);
  const q = query(
    colRef,
    where('inviteeEmail', '==', normalizedEmail),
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
