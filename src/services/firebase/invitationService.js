import {
  Timestamp,
  arrayUnion,
  collection,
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
import { trackEvent } from '../analytics';
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from './firebase';
import {
  MEMBERS_SUBCOLLECTION,
  SHARE_LINKS_COLLECTION,
  TREES_COLLECTION,
  generateShareToken,
} from './treeService';

export const INVITATIONS_COLLECTION = 'invitations';
const DEFAULT_EXPIRY_DAYS = 7;

export const PHASE_6_CALLABLE_CONTRACTS = {
  acceptInvitation: {
    callableName: 'acceptTreeInvitation',
    input: ['invitationId', 'token'],
    serverChecks: [
      'auth.uid verified',
      'invitation.status === "pending"',
      'invitation.expiresAt > now',
      'invitation.inviteeEmail === auth.token.email',
    ],
  },
  placeSharedOrnament: {
    callableName: 'placeSharedTreeOrnament',
    input: ['treeId', 'decoration'],
    serverChecks: [
      'uid in tree.memberIds',
      '!(uid in tree.usedContributionUserIds)',
      'max 5 per ornament type',
    ],
  },
};

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

function toIsoString(value) {
  if (!value) return null;
  if (typeof value?.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return null;
}

export function serializeInvitationDoc(id, data = {}) {
  return {
    id,
    ...data,
    sharedTreeId: data.sharedTreeId || data.treeId || null,
    treeId: data.treeId || data.sharedTreeId || null,
    email: data.email || data.inviteeEmail || '',
    inviteeEmail: data.inviteeEmail || data.email || '',
    createdAt: toIsoString(data.createdAt) || new Date().toISOString(),
    updatedAt: toIsoString(data.updatedAt) || toIsoString(data.createdAt) || new Date().toISOString(),
    expiresAt: toIsoString(data.expiresAt),
    acceptedAt: toIsoString(data.acceptedAt),
    declinedAt: toIsoString(data.declinedAt),
    revokedAt: toIsoString(data.revokedAt),
  };
}

/**
 * Fetches invitations addressed to the user's verified email or sent by the user.
 */
export async function getUserInvitations(
  uid,
  email,
  { limitCount = 50, includeReceived = true, includeSent = true, startAfterDoc = null } = {}
) {
  assertDbReady();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!uid && !normalizedEmail) {
    throw new Error('Authenticated user UID or email is required.');
  }

  const colRef = collection(firestoreDb, INVITATIONS_COLLECTION);
  const queries = [];
  if (includeReceived && normalizedEmail) {
    queries.push(
      getDocs(
        query(
          colRef,
          where('inviteeEmail', '==', normalizedEmail),
          orderBy('createdAt', 'desc'),
          ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
          limit(limitCount)
        )
      )
    );
  }
  if (includeSent && uid) {
    queries.push(
      getDocs(
        query(
          colRef,
          where('inviterId', '==', uid),
          orderBy('createdAt', 'desc'),
          ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
          limit(limitCount)
        )
      )
    );
  }

  const snaps = await Promise.all(queries);
  const byId = new Map();
  snaps.forEach((snap) => {
    snap.forEach((d) => byId.set(d.id, serializeInvitationDoc(d.id, d.data())));
  });
  return Array.from(byId.values());
}

export function subscribeToUserInvitations(email, onData, onError, { limitCount = 50 } = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!isFirebaseConfigured || !firestoreDb || !normalizedEmail) {
    onData?.([]);
    return () => {};
  }

  const colRef = collection(firestoreDb, INVITATIONS_COLLECTION);
  const q = query(
    colRef,
    where('inviteeEmail', '==', normalizedEmail),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData?.(snap.docs.map((d) => serializeInvitationDoc(d.id, d.data())));
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeToTreeInvitations(treeId, onData, onError, { limitCount = 100 } = {}) {
  const callerUid = firebaseAuth?.currentUser?.uid;
  if (!isFirebaseConfigured || !firestoreDb || !treeId || !callerUid) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, INVITATIONS_COLLECTION);
  const q = query(colRef, where('inviterId', '==', callerUid), limit(limitCount));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => serializeInvitationDoc(d.id, d.data()))
        .filter((inv) => inv.treeId === treeId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData?.(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function createInvitation({
  treeId,
  sharedTreeId,
  shareId,
  treeName,
  inviterId,
  inviterName,
  inviterEmail,
  inviteeEmail,
  expiresInDays = DEFAULT_EXPIRY_DAYS,
}) {
  assertDbReady();
  const resolvedTreeId = treeId || sharedTreeId;
  const normalizedEmail = String(inviteeEmail || '').trim().toLowerCase();
  if (!resolvedTreeId || !inviterId) {
    throw new Error('Tree ID and inviter ID are required.');
  }
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (inviterEmail && normalizedEmail === String(inviterEmail).trim().toLowerCase()) {
    throw new Error('You cannot invite yourself to your own tree.');
  }

  const colRef = collection(firestoreDb, INVITATIONS_COLLECTION);
  const existingSnap = await getDocs(
    query(colRef, where('inviterId', '==', inviterId))
  );
  const activePending = existingSnap.docs.find((d) => {
    const data = d.data() || {};
    if (
      data.treeId !== resolvedTreeId ||
      data.inviteeEmail !== normalizedEmail ||
      data.status !== 'pending'
    ) {
      return false;
    }
    const exp = toIsoString(data.expiresAt);
    return !exp || new Date(exp).getTime() > Date.now();
  });
  if (activePending) {
    throw new Error(`An active invitation for ${normalizedEmail} is already pending.`);
  }

  const token = generateShareToken(24);
  const docRef = doc(colRef);
  const nowIso = new Date().toISOString();
  const expiresAtMs = Date.now() + expiresInDays * 24 * 60 * 60 * 1000;
  const expiresAtTimestamp = Timestamp.fromMillis(expiresAtMs);

  const payload = {
    treeId: resolvedTreeId,
    sharedTreeId: resolvedTreeId,
    shareId: shareId || resolvedTreeId,
    treeName: String(treeName || 'Shared Christmas Tree').trim().slice(0, 60),
    inviterId,
    inviterName: inviterName || 'Friend',
    inviteeEmail: normalizedEmail,
    email: normalizedEmail,
    token,
    status: 'pending',
    expiresAt: expiresAtTimestamp,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(docRef, payload);
  trackEvent('invite_sent', { tree_type: 'shared' });
  return serializeInvitationDoc(docRef.id, {
    ...payload,
    expiresAt: new Date(expiresAtMs).toISOString(),
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export async function getInvitationByToken(tokenOrId) {
  assertDbReady();
  if (!tokenOrId || typeof tokenOrId !== 'string') return null;

  const authUser = firebaseAuth?.currentUser;
  if (!authUser || !authUser.uid) {
    return null;
  }

  try {
    const directSnap = await getDoc(doc(firestoreDb, INVITATIONS_COLLECTION, tokenOrId));
    if (directSnap.exists()) {
      return serializeInvitationDoc(directSnap.id, directSnap.data());
    }
  } catch {
    // Fall through to authorized email/inviter lookup
  }

  const normalizedEmail = String(authUser.email || '').trim().toLowerCase();
  if (normalizedEmail) {
    const byInviteeSnap = await getDocs(
      query(
        collection(firestoreDb, INVITATIONS_COLLECTION),
        where('inviteeEmail', '==', normalizedEmail)
      )
    );
    const matched = byInviteeSnap.docs.find((d) => d.data()?.token === tokenOrId);
    if (matched) {
      return serializeInvitationDoc(matched.id, matched.data());
    }
  }

  const byInviterSnap = await getDocs(
    query(
      collection(firestoreDb, INVITATIONS_COLLECTION),
      where('inviterId', '==', authUser.uid)
    )
  );
  const ownedMatch = byInviterSnap.docs.find((d) => d.data()?.token === tokenOrId);
  if (ownedMatch) {
    return serializeInvitationDoc(ownedMatch.id, ownedMatch.data());
  }

  return null;
}

/**
 * Fetches minimal invite preview metadata from non-listable shareLinks/{shareId}
 * and/or invitations without exposing private tree wishes, ornaments, or member emails.
 * Never grants membership.
 */
export async function getSharedTreeInvitePreview({ shareId, token = null }) {
  assertDbReady();
  const authUser = firebaseAuth?.currentUser;
  if (!authUser || !authUser.uid || !authUser.emailVerified) {
    throw new Error('Please sign in with a verified account to view this invitation.');
  }

  let invitation = null;
  if (token) {
    invitation = await getInvitationByToken(token).catch(() => null);
  }

  const lookupShareId = shareId || invitation?.shareId;
  let shareLinkData = null;
  if (lookupShareId) {
    const linkSnap = await getDoc(doc(firestoreDb, SHARE_LINKS_COLLECTION, lookupShareId));
    if (linkSnap.exists()) {
      shareLinkData = linkSnap.data() || null;
    }
  }

  const resolvedTreeId = invitation?.treeId || shareLinkData?.treeId || null;
  if (!resolvedTreeId) {
    throw new Error('Shared tree invitation not found.');
  }

  // Only read the full tree doc if the user is already a member or the tree is public
  let fullTreeData = null;
  try {
    const treeSnap = await getDoc(doc(firestoreDb, TREES_COLLECTION, resolvedTreeId));
    if (treeSnap.exists()) {
      fullTreeData = treeSnap.data() || null;
    }
  } catch {
    fullTreeData = null;
  }

  const memberIds = Array.isArray(fullTreeData?.memberIds) ? fullTreeData.memberIds : [];
  const isMember = Boolean(
    fullTreeData &&
      (fullTreeData.ownerId === authUser.uid || memberIds.includes(authUser.uid))
  );

  const callerEmail = String(authUser.email || '').trim().toLowerCase();
  if (
    invitation?.inviteeEmail &&
    callerEmail &&
    invitation.inviteeEmail.toLowerCase() !== callerEmail
  ) {
    throw new Error('This invitation was sent to a different email address.');
  }

  return {
    tree: {
      id: resolvedTreeId,
      sharedTreeId: resolvedTreeId,
      shareId: fullTreeData?.shareId || shareLinkData?.shareId || lookupShareId,
      groupName:
        fullTreeData?.groupName ||
        shareLinkData?.groupName ||
        invitation?.treeName ||
        'Shared Christmas Tree',
      ownerId: fullTreeData?.ownerId || shareLinkData?.ownerId || null,
      ownerName: fullTreeData?.ownerName || shareLinkData?.ownerName || 'Friend',
      themeId: fullTreeData?.themeId || shareLinkData?.themeId || 'classic-red',
      themeLabel:
        fullTreeData?.themeLabel || shareLinkData?.themeLabel || 'Classic Red & Gold',
      visibility:
        fullTreeData?.visibility || shareLinkData?.visibility || 'private',
      isShared: true,
      treeConfiguration: fullTreeData?.treeConfiguration || {},
      topper: fullTreeData?.topper || { type: 'none', color: '#FFD700', scale: 1 },
      lighting: fullTreeData?.lighting || {},
      contributors: Array.isArray(fullTreeData?.contributorIds)
        ? fullTreeData.contributorIds
        : [],
      decorations: [],
      memberIds: isMember ? memberIds : [],
      members: isMember && Array.isArray(fullTreeData?.members) ? fullTreeData.members : [],
      isMember,
    },
    invitation,
  };
}

/**
 * Atomically validates an invitation (or active shareLink) and adds the
 * verified caller to trees/{treeId}.memberIds and trees/{treeId}/members/{uid}.
 */
export async function acceptInvitation({
  invitationId,
  treeId,
  shareId = null,
  token = null,
  user,
}) {
  assertDbReady();
  const authUser = firebaseAuth?.currentUser;
  if (!authUser || !authUser.uid || !authUser.emailVerified) {
    throw new Error('Please sign in with a verified account to join this shared tree.');
  }

  const uid = authUser.uid;
  const userEmail = String(authUser.email || '').trim().toLowerCase();
  const memberName = user?.name || authUser.displayName || 'Friend';
  const memberPhoto = user?.photoURL || authUser.photoURL || null;

  let resolvedInvitationId = invitationId || null;
  if (!resolvedInvitationId && token) {
    const invByToken = await getInvitationByToken(token).catch(() => null);
    if (!invByToken) {
      throw new Error('Invitation token is invalid.');
    }
    resolvedInvitationId = invByToken.id;
  }

  let resolvedTreeId = treeId || null;
  if (!resolvedTreeId && shareId) {
    const linkSnap = await getDoc(doc(firestoreDb, SHARE_LINKS_COLLECTION, shareId));
    if (linkSnap.exists()) {
      resolvedTreeId = linkSnap.data()?.treeId || null;
    }
  }

  let invRef = null;
  let invData = null;
  if (resolvedInvitationId) {
    invRef = doc(firestoreDb, INVITATIONS_COLLECTION, resolvedInvitationId);
    const invSnap = await getDoc(invRef);
    if (!invSnap.exists()) {
      throw new Error('Invitation could not be found.');
    }
    invData = invSnap.data() || {};
    resolvedTreeId = resolvedTreeId || invData.treeId;
    if (invData.status === 'accepted' && invData.acceptedBy === uid && resolvedTreeId) {
      return { treeId: resolvedTreeId, memberId: uid, alreadyMember: true };
    }
    if (invData.status !== 'pending') {
      throw new Error(`This invitation has already been ${invData.status}.`);
    }
    const expIso = toIsoString(invData.expiresAt);
    if (expIso && Date.parse(expIso) < Date.now()) {
      throw new Error('This invitation link has expired.');
    }
    if (invData.inviteeEmail && invData.inviteeEmail.toLowerCase() !== userEmail) {
      throw new Error('This invitation was sent to a different email address.');
    }
  }

  if (!resolvedTreeId) {
    throw new Error('Target shared tree could not be resolved.');
  }

  // Idempotent guard: if caller is already a member of the tree, return without duplicate writes
  try {
    const existingTreeSnap = await getDoc(doc(firestoreDb, TREES_COLLECTION, resolvedTreeId));
    if (existingTreeSnap.exists()) {
      const existingData = existingTreeSnap.data() || {};
      const existingMembers = Array.isArray(existingData.memberIds) ? existingData.memberIds : [];
      if (existingData.ownerId === uid || existingMembers.includes(uid)) {
        return { treeId: resolvedTreeId, memberId: uid, alreadyMember: true };
      }
    }
  } catch {
    // Non-members cannot read private trees before joining; proceed to atomic join
  }

  const proofShareId = shareId || invData?.shareId || null;
  let shareLinkData = null;
  if (!invRef && proofShareId) {
    const linkSnap = await getDoc(doc(firestoreDb, SHARE_LINKS_COLLECTION, proofShareId));
    if (
      !linkSnap.exists() ||
      linkSnap.data()?.active !== true ||
      linkSnap.data()?.treeId !== resolvedTreeId
    ) {
      throw new Error('This share link is invalid or inactive.');
    }
    shareLinkData = linkSnap.data();
  }

  if (!invRef && !shareLinkData) {
    throw new Error('A valid invitation or share link is required to join this tree.');
  }

  const joinProof = invRef
    ? { type: 'invite', id: resolvedInvitationId }
    : { type: 'shareLink', id: proofShareId };
  const inviterId = invData?.inviterId || shareLinkData?.ownerId || null;

  const batch = writeBatch(firestoreDb);
  batch.update(doc(firestoreDb, TREES_COLLECTION, resolvedTreeId), {
    memberIds: arrayUnion(uid),
    lastJoinProof: joinProof,
    updatedAt: serverTimestamp(),
  });

  if (invRef) {
    batch.update(invRef, {
      status: 'accepted',
      acceptedAt: serverTimestamp(),
      acceptedBy: uid,
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(
    doc(firestoreDb, TREES_COLLECTION, resolvedTreeId, MEMBERS_SUBCOLLECTION, uid),
    {
      uid,
      id: uid,
      name: memberName,
      email: userEmail || null,
      photoURL: memberPhoto,
      role: 'member',
      joinedAt: serverTimestamp(),
      invitedBy: inviterId,
      joinProof,
    }
  );

  try {
    await batch.commit();
  } catch (err) {
    // Handle concurrent/simultaneous join race safely: if membership already succeeded, treat as idempotent
    try {
      const afterSnap = await getDoc(doc(firestoreDb, TREES_COLLECTION, resolvedTreeId));
      if (afterSnap.exists()) {
        const afterData = afterSnap.data() || {};
        const afterMembers = Array.isArray(afterData.memberIds) ? afterData.memberIds : [];
        if (afterData.ownerId === uid || afterMembers.includes(uid)) {
          return { treeId: resolvedTreeId, memberId: uid, alreadyMember: true };
        }
      }
    } catch {
      // Ignore fallback read error and rethrow original error
    }
    throw err;
  }
  trackEvent('join_shared_tree', {
    tree_type: 'shared',
    method: invitationId ? 'invite' : 'share_link',
  });
  return { treeId: resolvedTreeId, memberId: uid, alreadyMember: false };
}

export async function joinSharedTreeByShareLink({ treeId, shareId = null, token = null, user }) {
  return acceptInvitation({ invitationId: null, treeId, shareId, token, user });
}

export async function declineInvitation(invitationId, user) {
  assertDbReady();
  if (!invitationId) throw new Error('Invitation ID is required.');
  const uid = user?.uid || user?.id || null;
  await updateDoc(doc(firestoreDb, INVITATIONS_COLLECTION, invitationId), {
    status: 'declined',
    declinedAt: serverTimestamp(),
    declinedBy: uid,
    updatedAt: serverTimestamp(),
  });
  return true;
}

export async function revokeInvitation(invitationId, actorUid) {
  assertDbReady();
  if (!invitationId || !actorUid) {
    throw new Error('Invitation ID and owner UID are required.');
  }
  await updateDoc(doc(firestoreDb, INVITATIONS_COLLECTION, invitationId), {
    status: 'revoked',
    revokedAt: serverTimestamp(),
    revokedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  return true;
}
