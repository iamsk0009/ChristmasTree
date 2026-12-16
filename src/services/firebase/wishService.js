import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from './firebase';
import { trackEvent } from '../analytics';
import { TREES_COLLECTION } from './treeService';
import {
  getNextChristmasRevealAt,
  getWishDisplayStatus,
  isWishRevealed,
} from '../../utils/christmasReveal';
import { WISH_MAX_LENGTH, WISH_MIN_LENGTH } from '../../utils/wishHelpers';

export const WISHES_SUBCOLLECTION = 'wishes';
export const PERSONAL_WISHES_SUBCOLLECTION = 'personalWishes';
export const PERSONAL_WISH_TREE_PREFIX = 'personal_';
export const WISH_DECORATIONS_SUBCOLLECTION = 'wishDecorations';
export const WISH_KEEPSAKE_STYLE = 'wish-keepsake';

export function getPersonalWishTreeId(uid) {
  return uid ? `${PERSONAL_WISH_TREE_PREFIX}${uid}` : null;
}

export function isPersonalWishTreeId(treeId) {
  return typeof treeId === 'string' && treeId.startsWith(PERSONAL_WISH_TREE_PREFIX);
}

function resolveWishCollectionRef(treeId, uid = null) {
  if (isPersonalWishTreeId(treeId)) {
    const callerUid = uid || firebaseAuth?.currentUser?.uid;
    if (!callerUid || treeId !== getPersonalWishTreeId(callerUid)) {
      throw new Error('You can only access your own personal wishes.');
    }
    return collection(firestoreDb, 'users', callerUid, PERSONAL_WISHES_SUBCOLLECTION);
  }
  return collection(firestoreDb, TREES_COLLECTION, treeId, WISHES_SUBCOLLECTION);
}

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

function assertVerifiedAuth() {
  const user = firebaseAuth?.currentUser;
  if (!user || !user.uid) {
    throw new Error('Please sign in to manage Christmas wishes.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before posting wishes.');
  }
  return user;
}

function toIsoString(val) {
  if (!val) return null;
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  return null;
}

export function serializeWishDoc(id, data = {}, treeIdFallback = null) {
  const storedRevealAt = data.revealAt || data.unlockAt || getNextChristmasRevealAt();
  const revealAt = toIsoString(storedRevealAt) || storedRevealAt;
  return {
    id,
    wishId: data.wishId || id,
    treeId: data.treeId || treeIdFallback,
    senderId: data.senderId || null,
    senderName: data.isAnonymous ? 'Anonymous' : data.senderName || 'Friend',
    senderPhotoURL: data.isAnonymous ? null : data.senderPhotoURL || null,
    isAnonymous: Boolean(data.isAnonymous),
    message: typeof data.message === 'string' ? data.message : '',
    ornamentId: data.ornamentId ?? null,
    visibility: data.visibility || 'friends',
    revealAt,
    unlockAt: revealAt,
    status: data.status || 'locked',
    createdAt: toIsoString(data.createdAt) || new Date().toISOString(),
    updatedAt: toIsoString(data.updatedAt) || toIsoString(data.createdAt) || new Date().toISOString(),
  };
}

export function serializeWishDecorationDoc(id, data = {}, treeIdFallback = null) {
  const isAnonymous = Boolean(data.isAnonymous);
  return {
    id,
    wishId: data.wishId || id,
    treeId: data.treeId || treeIdFallback,
    senderId: data.senderId || null,
    senderLabel: isAnonymous ? 'Anonymous' : data.senderLabel || 'Friend',
    isAnonymous,
    ornamentStyle: data.ornamentStyle || WISH_KEEPSAKE_STYLE,
    createdAt: toIsoString(data.createdAt) || new Date().toISOString(),
  };
}

export function getWishUnlockStatus(wish, now = new Date()) {
  const revealAt = wish?.revealAt || wish?.unlockAt || getNextChristmasRevealAt(now);
  const revealed = isWishRevealed({ revealAt }, now);
  return {
    revealed,
    status: getWishDisplayStatus({ revealAt }, now),
    unlockAt: revealAt,
  };
}

async function assertTreeMembership(treeId, uid) {
  const treeSnap = await getDoc(doc(firestoreDb, TREES_COLLECTION, treeId));
  if (!treeSnap.exists()) {
    throw new Error('Shared tree not found.');
  }
  const data = treeSnap.data() || {};
  const memberIds = Array.isArray(data.memberIds) ? data.memberIds : [];
  if (data.ownerId !== uid && !memberIds.includes(uid)) {
    throw new Error('Only accepted group members can leave wishes on this tree.');
  }
  return data;
}

/**
 * Creates a sealed Christmas wish in trees/{treeId}/wishes/{wishId}.
 * Authoritative senderId is always derived from firebaseAuth.currentUser.uid.
 */
export async function createWish({
  treeId,
  wishId = null,
  senderName = '',
  senderPhotoURL = null,
  isAnonymous = false,
  message = '',
  ornamentId = null,
}) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }

  const trimmedMsg = String(message || '').trim();
  if (trimmedMsg.length < WISH_MIN_LENGTH) {
    throw new Error(`Your wish must be at least ${WISH_MIN_LENGTH} characters.`);
  }
  if (trimmedMsg.length > WISH_MAX_LENGTH) {
    throw new Error(`Your wish must be ${WISH_MAX_LENGTH} characters or fewer.`);
  }

  const isPersonal = isPersonalWishTreeId(treeId);
  if (!isPersonal) {
    await assertTreeMembership(treeId, authUser.uid);
  }

  const colRef = resolveWishCollectionRef(treeId, authUser.uid);
  const docRef = wishId ? doc(colRef, wishId) : doc(colRef);
  const decRef = isPersonal
    ? null
    : doc(
        collection(firestoreDb, TREES_COLLECTION, treeId, WISH_DECORATIONS_SUBCOLLECTION),
        docRef.id
      );

  // Prevent duplicate submissions on retries if the same wishId already exists.
  // Firestore rules evaluate resource.data.senderId == uid() on read, which returns
  // permission-denied when the document does not exist yet (resource == null) prior to Dec 25.
  if (wishId) {
    try {
      const existing = await getDoc(docRef);
      if (existing.exists()) {
        return serializeWishDoc(existing.id, existing.data(), treeId);
      }
    } catch (err) {
      if (err?.code !== 'permission-denied') {
        throw err;
      }
    }
  }

  const anon = Boolean(isAnonymous);
  const resolvedName = anon
    ? 'Anonymous'
    : String(senderName || authUser.displayName || 'Friend').trim().slice(0, 40) || 'Friend';

  const nowIso = new Date().toISOString();
  const revealAt = new Date(getNextChristmasRevealAt());
  const payload = {
    wishId: docRef.id,
    treeId,
    senderId: authUser.uid,
    senderName: resolvedName,
    senderPhotoURL: anon ? null : senderPhotoURL || authUser.photoURL || null,
    isAnonymous: anon,
    message: trimmedMsg,
    ornamentId: isPersonal ? null : ornamentId ?? null,
    visibility: isPersonal ? 'private' : 'friends',
    revealAt,
    unlockAt: revealAt,
    status: 'locked',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (isPersonal) {
    await setDoc(docRef, payload);
    trackEvent('wish_created', { tree_type: 'personal' });
  } else {
    const decPayload = {
      wishId: docRef.id,
      treeId,
      senderId: authUser.uid,
      senderLabel: resolvedName,
      isAnonymous: anon,
      ornamentStyle: WISH_KEEPSAKE_STYLE,
      createdAt: serverTimestamp(),
    };

    const batch = writeBatch(firestoreDb);
    batch.set(docRef, payload);
    batch.set(decRef, decPayload);
    await batch.commit();
    trackEvent('wish_created', { tree_type: 'shared' });
  }
  return serializeWishDoc(
    docRef.id,
    {
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    treeId
  );
}

/**
 * Fetches wishes for trees/{treeId}/wishes.
 * Before December 25, Firestore rules block reading other members' locked wishes;
 * if the full query is denied, falls back to reading the caller's own wishes.
 */
export async function getTreeWishes(treeId, { uid = null, limitCount = 100, startAfterDoc = null } = {}) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }

  const colRef = resolveWishCollectionRef(treeId, uid);
  try {
    const q = query(
      colRef,
      orderBy('createdAt', 'desc'),
      ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => serializeWishDoc(d.id, d.data(), treeId));
  } catch (err) {
    const callerUid = uid || firebaseAuth?.currentUser?.uid;
    if (err?.code === 'permission-denied' && callerUid) {
      const ownQ = query(colRef, where('senderId', '==', callerUid), limit(limitCount));
      const ownSnap = await getDocs(ownQ);
      return ownSnap.docs
        .map((d) => serializeWishDoc(d.id, d.data(), treeId))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }
    throw err;
  }
}

export async function getWishById(treeId, wishId) {
  assertDbReady();
  if (!treeId || !wishId) return null;
  const colRef = resolveWishCollectionRef(treeId);
  const snap = await getDoc(doc(colRef, wishId));
  if (!snap.exists()) return null;
  return serializeWishDoc(snap.id, snap.data(), treeId);
}

export async function updateWish(
  treeId,
  wishId,
  { message, senderName, isAnonymous, ornamentId } = {}
) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  if (!treeId || !wishId) {
    throw new Error('Tree ID and Wish ID are required.');
  }

  const isPersonal = isPersonalWishTreeId(treeId);
  const ref = doc(resolveWishCollectionRef(treeId, authUser.uid), wishId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error('Wish not found.');
  }
  const existing = snap.data() || {};
  if (existing.senderId !== authUser.uid) {
    throw new Error('You can only edit your own wish.');
  }

  const updates = {
    updatedAt: serverTimestamp(),
  };

  if (typeof message === 'string') {
    const trimmed = message.trim();
    if (trimmed.length < WISH_MIN_LENGTH) {
      throw new Error(`Your wish must be at least ${WISH_MIN_LENGTH} characters.`);
    }
    if (trimmed.length > WISH_MAX_LENGTH) {
      throw new Error(`Your wish must be ${WISH_MAX_LENGTH} characters or fewer.`);
    }
    updates.message = trimmed;
  }

  if (typeof isAnonymous === 'boolean') {
    updates.isAnonymous = isAnonymous;
    updates.senderName = isAnonymous
      ? 'Anonymous'
      : String(senderName || authUser.displayName || existing.senderName || 'Friend')
          .trim()
          .slice(0, 40) || 'Friend';
  } else if (typeof senderName === 'string' && !existing.isAnonymous) {
    const trimmedName = senderName.trim().slice(0, 40);
    if (trimmedName) updates.senderName = trimmedName;
  }

  if (ornamentId !== undefined) {
    updates.ornamentId = ornamentId;
  }

  if (isPersonal) {
    await updateDoc(ref, updates);
  } else {
    const decRef = doc(firestoreDb, TREES_COLLECTION, treeId, WISH_DECORATIONS_SUBCOLLECTION, wishId);
    const decSnap = await getDoc(decRef).catch(() => null);
    const batch = writeBatch(firestoreDb);
    batch.update(ref, updates);
    if (decSnap?.exists() && (updates.isAnonymous !== undefined || updates.senderName !== undefined)) {
      const nextAnon =
        updates.isAnonymous !== undefined ? updates.isAnonymous : Boolean(existing.isAnonymous);
      const nextLabel = nextAnon
        ? 'Anonymous'
        : updates.senderName || existing.senderName || 'Friend';
      batch.update(decRef, {
        isAnonymous: nextAnon,
        senderLabel: nextLabel,
      });
    }
    await batch.commit();
  }
  return serializeWishDoc(
    wishId,
    {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    },
    treeId
  );
}

export async function deleteWish(treeId, wishId) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  if (!treeId || !wishId) {
    throw new Error('Tree ID and Wish ID are required.');
  }
  const isPersonal = isPersonalWishTreeId(treeId);
  const ref = doc(resolveWishCollectionRef(treeId, authUser.uid), wishId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return true;
  if (snap.data()?.senderId !== authUser.uid) {
    throw new Error('You can only delete your own wish.');
  }
  if (isPersonal) {
    await deleteDoc(ref);
    return true;
  }
  const decRef = doc(firestoreDb, TREES_COLLECTION, treeId, WISH_DECORATIONS_SUBCOLLECTION, wishId);
  const batch = writeBatch(firestoreDb);
  batch.delete(ref);
  batch.delete(decRef);
  await batch.commit();
  return true;
}

export function subscribeToWishDecorations(treeId, onData, onError, { limitCount = 100 } = {}) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, WISH_DECORATIONS_SUBCOLLECTION);
  const q = query(colRef, orderBy('createdAt', 'asc'), limit(limitCount));
  let active = true;

  const unsub = onSnapshot(
    q,
    (snap) => {
      if (!active) return;
      onData?.(snap.docs.map((d) => serializeWishDecorationDoc(d.id, d.data(), treeId)));
    },
    (error) => {
      if (!active) return;
      onError?.(error);
    }
  );

  return () => {
    active = false;
    unsub();
  };
}

export function subscribeToTreeWishes(treeId, onData, onError, { uid = null, limitCount = 100 } = {}) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.([]);
    return () => {};
  }
  let colRef;
  try {
    colRef = resolveWishCollectionRef(treeId, uid);
  } catch (err) {
    onError?.(err);
    return () => {};
  }
  let active = true;
  let fallbackUnsub = null;

  const fullQ = query(colRef, orderBy('createdAt', 'desc'), limit(limitCount));
  const mainUnsub = onSnapshot(
    fullQ,
    (snap) => {
      if (!active) return;
      onData?.(snap.docs.map((d) => serializeWishDoc(d.id, d.data(), treeId)));
    },
    (error) => {
      if (!active) return;
      const callerUid = uid || firebaseAuth?.currentUser?.uid;
      if (error?.code === 'permission-denied' && callerUid && !fallbackUnsub) {
        const ownQ = query(colRef, where('senderId', '==', callerUid), limit(limitCount));
        fallbackUnsub = onSnapshot(
          ownQ,
          (ownSnap) => {
            if (!active) return;
            const list = ownSnap.docs
              .map((d) => serializeWishDoc(d.id, d.data(), treeId))
              .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
            onData?.(list);
          },
          (fallbackErr) => {
            onError?.(fallbackErr);
          }
        );
        return;
      }
      onError?.(error);
    }
  );

  return () => {
    active = false;
    mainUnsub();
    if (fallbackUnsub) fallbackUnsub();
  };
}
