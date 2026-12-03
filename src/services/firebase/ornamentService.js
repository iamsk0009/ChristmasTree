import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from './firebase';
import { TREES_COLLECTION } from './treeService';
import { MAX_ORNAMENTS_PER_TYPE } from '../../utils/contributionRules';

export const ORNAMENTS_SUBCOLLECTION = 'ornaments';
export const CONTRIBUTIONS_SUBCOLLECTION = 'contributions';
export const TYPE_COUNTS_SUBCOLLECTION = 'typeCounts';

const ALLOWED_CATALOG_IDS = new Set([
  'classic-bauble',
  'champagne-bauble',
  'sapphire-bauble',
  'golden-bell',
  'silver-bell',
  'star-ornament',
  'crystal-star',
  'candy-cane',
  'gingerbread',
  'snow-globe',
  'velvet-bow',
  'gift',
  'bauble',
  'bell',
  'star',
  'candy',
  'bow',
]);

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

// ---------------------------------------------------------------------------
// Phase 6.2B: Spark-Compatible Transactional Shared Tree Contributions
// ---------------------------------------------------------------------------

function assertVerifiedAuth() {
  const user = firebaseAuth?.currentUser;
  if (!user || !user.uid) {
    throw new Error('Please sign in to contribute to a shared tree.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before contributing to a shared tree.');
  }
  return user;
}

function sanitizeVector3(val, fallback) {
  if (!Array.isArray(val) || val.length !== 3) return fallback;
  return val.map((n, idx) =>
    typeof n === 'number' && Number.isFinite(n) ? Number(n.toFixed(4)) : fallback[idx]
  );
}

function validateDecorationPayload(decoration) {
  if (!decoration || typeof decoration !== 'object') {
    throw new Error('Decoration configuration is required.');
  }
  const catalogId = String(
    decoration.catalogId || decoration.ornamentId || decoration.decorationType || decoration.shape || ''
  ).trim();
  const decorationType = String(decoration.decorationType || decoration.shape || catalogId).trim();

  if (!catalogId || !ALLOWED_CATALOG_IDS.has(catalogId)) {
    throw new Error('Invalid ornament type selected.');
  }

  return {
    catalogId,
    decorationType,
    name: String(decoration.name || 'Ornament').trim().slice(0, 60),
    color: typeof decoration.color === 'string' ? decoration.color.slice(0, 24) : '#D92626',
    position: sanitizeVector3(decoration.position, [0, 1.5, 0.8]),
    rotation: sanitizeVector3(decoration.rotation, [0, 0, 0]),
    scale:
      typeof decoration.scale === 'number' && Number.isFinite(decoration.scale)
        ? Math.min(2, Math.max(0.05, Number(decoration.scale.toFixed(4))))
        : 0.16,
    metalness:
      typeof decoration.metalness === 'number' && Number.isFinite(decoration.metalness)
        ? Math.min(1, Math.max(0, Number(decoration.metalness)))
        : 0.45,
    roughness:
      typeof decoration.roughness === 'number' && Number.isFinite(decoration.roughness)
        ? Math.min(1, Math.max(0, Number(decoration.roughness)))
        : 0.25,
  };
}

function mapFirestoreContributionError(err, fallbackMsg) {
  const code = String(err?.code || '');
  const rawMsg = String(err?.message || '').trim();
  if (code.includes('permission-denied')) {
    return rawMsg && !rawMsg.toLowerCase().includes('missing or insufficient')
      ? rawMsg
      : 'Permission denied: you may have already used your contribution slot, reached the 5-per-type limit, or are not a member of this tree.';
  }
  if (code.includes('not-found')) {
    return 'Shared tree or contribution record was not found.';
  }
  if (code.includes('unavailable') || code.includes('aborted')) {
    return 'Network or concurrent update conflict. Please try again.';
  }
  return rawMsg || fallbackMsg || 'Contribution request failed.';
}

/**
 * Atomically adds a participant's single allowed decoration to a shared tree
 * using a Firestore transaction backed by deterministic contributions/{uid}
 * and typeCounts/{catalogId} documents enforced by Security Rules.
 */
export async function addSharedTreeContribution({ treeId, decoration }) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  const uid = authUser.uid;
  const actorName = authUser.displayName || authUser.email || 'Friend';
  const actorPhoto = authUser.photoURL || null;

  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Shared tree ID is required.');
  }

  const config = validateDecorationPayload(decoration);
  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const contributionRef = doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, uid);
  const ornamentRef = doc(collection(treeRef, ORNAMENTS_SUBCOLLECTION));
  const typeCountRef = doc(treeRef, TYPE_COUNTS_SUBCOLLECTION, config.catalogId);

  // Establish actual existing active ornament count before initializing a missing type counter
  const preTypeCountSnap = await getDoc(typeCountRef);
  if (!preTypeCountSnap.exists()) {
    const existingTypeSnap = await getDocs(
      query(
        collection(treeRef, ORNAMENTS_SUBCOLLECTION),
        where('catalogId', '==', config.catalogId)
      )
    );
    if (existingTypeSnap.size > 0) {
      throw new Error(
        'This shared tree has existing ornaments that need a one-time type-counter reconciliation before adding new decorations.'
      );
    }
  }

  try {
    const result = await runTransaction(firestoreDb, async (tx) => {
      const [treeSnap, contribSnap, typeCountSnap] = await Promise.all([
        tx.get(treeRef),
        tx.get(contributionRef),
        tx.get(typeCountRef),
      ]);

      if (!treeSnap.exists()) {
        throw new Error('Shared tree not found.');
      }
      const treeData = treeSnap.data() || {};
      if (treeData.isShared !== true) {
        throw new Error('Target tree is not a shared tree.');
      }

      const memberIds = Array.isArray(treeData.memberIds) ? treeData.memberIds : [];
      if (treeData.ownerId !== uid && !memberIds.includes(uid)) {
        throw new Error('You must join this shared tree before contributing.');
      }

      const usedIds = Array.isArray(treeData.usedContributionUserIds)
        ? treeData.usedContributionUserIds
        : [];
      if (contribSnap.exists() || usedIds.includes(uid)) {
        throw new Error('You have already used your one contribution slot for this shared tree.');
      }

      const currentTypeCount = typeCountSnap.exists()
        ? Number(typeCountSnap.data()?.count || 0)
        : 0;
      if (currentTypeCount >= MAX_ORNAMENTS_PER_TYPE) {
        throw new Error(
          `Maximum ${MAX_ORNAMENTS_PER_TYPE} of this ornament type reached on this tree.`
        );
      }

      const contributionDoc = {
        contributionId: uid,
        treeId,
        participantId: uid,
        participantName: actorName,
        participantPhotoUrl: actorPhoto,
        ornamentId: ornamentRef.id,
        ornamentType: config.decorationType,
        catalogId: config.catalogId,
        decorationConfiguration: config,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const ornamentDoc = {
        id: ornamentRef.id,
        decorationId: ornamentRef.id,
        contributionId: uid,
        treeId,
        sharedTreeId: treeId,
        contributorId: uid,
        contributorName: actorName,
        catalogId: config.catalogId,
        shape: config.decorationType,
        decorationType: config.decorationType,
        name: config.name,
        color: config.color,
        position: config.position,
        rotation: config.rotation,
        scale: config.scale,
        metalness: config.metalness,
        roughness: config.roughness,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.set(contributionRef, contributionDoc);
      tx.set(ornamentRef, ornamentDoc);
      if (typeCountSnap.exists()) {
        tx.update(typeCountRef, {
          catalogId: config.catalogId,
          count: currentTypeCount + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(typeCountRef, {
          catalogId: config.catalogId,
          count: 1,
          updatedAt: serverTimestamp(),
        });
      }

      const nextUsed = usedIds.includes(uid) ? usedIds : [...usedIds, uid];
      const existingContribs = Array.isArray(treeData.contributorIds)
        ? treeData.contributorIds
        : [];
      const nextContribs = existingContribs.includes(uid)
        ? existingContribs
        : [...existingContribs, uid];

      tx.update(treeRef, {
        usedContributionUserIds: nextUsed,
        contributorIds: nextContribs,
        ornamentCount: Number(treeData.ornamentCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });

      const nowIso = new Date().toISOString();
      return {
        ok: true,
        contributionId: uid,
        ornamentId: ornamentRef.id,
        decoration: {
          ...ornamentDoc,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      };
    });

    return result;
  } catch (err) {
    throw new Error(mapFirestoreContributionError(err, 'Could not save your contribution.'));
  }
}

/**
 * Atomically marks a participant's contribution as deleted, removes the visible
 * ornament, and decrements active typeCount WITHOUT restoring their contribution slot.
 */
export async function removeSharedTreeContribution({ treeId }) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  const uid = authUser.uid;
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Shared tree ID is required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const contributionRef = doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, uid);

  try {
    await runTransaction(firestoreDb, async (tx) => {
      const [treeSnap, contribSnap] = await Promise.all([
        tx.get(treeRef),
        tx.get(contributionRef),
      ]);

      if (!treeSnap.exists()) {
        throw new Error('Shared tree not found.');
      }
      if (!contribSnap.exists()) {
        throw new Error('You do not have a contribution on this shared tree.');
      }
      const contrib = contribSnap.data() || {};
      if (contrib.participantId !== uid) {
        throw new Error('You can only remove your own contribution.');
      }
      if (contrib.status === 'deleted') {
        throw new Error('This contribution has already been deleted.');
      }

      const catalogId = contrib.catalogId;
      const typeCountRef = catalogId
        ? doc(treeRef, TYPE_COUNTS_SUBCOLLECTION, catalogId)
        : null;
      const typeCountSnap = typeCountRef ? await tx.get(typeCountRef) : null;

      if (contrib.ornamentId) {
        tx.delete(doc(treeRef, ORNAMENTS_SUBCOLLECTION, contrib.ornamentId));
      }

      tx.update(contributionRef, {
        status: 'deleted',
        deletedAt: serverTimestamp(),
        deletedBy: uid,
        updatedAt: serverTimestamp(),
      });

      if (typeCountRef && typeCountSnap?.exists()) {
        const nextCount = Math.max(0, Number(typeCountSnap.data()?.count || 0) - 1);
        tx.update(typeCountRef, {
          count: nextCount,
          updatedAt: serverTimestamp(),
        });
      }

      const treeData = treeSnap.data() || {};
      const nextContribs = (
        Array.isArray(treeData.contributorIds) ? treeData.contributorIds : []
      ).filter((id) => id !== uid);

      tx.update(treeRef, {
        contributorIds: nextContribs,
        ornamentCount: Math.max(0, Number(treeData.ornamentCount || 0) - 1),
        updatedAt: serverTimestamp(),
      });
    });

    return { ok: true, contributionId: uid, status: 'deleted' };
  } catch (err) {
    throw new Error(mapFirestoreContributionError(err, 'Could not remove your contribution.'));
  }
}

export async function updateSharedTreeContribution({ treeId, updates }) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  const uid = authUser.uid;
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Shared tree ID is required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const contributionRef = doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, uid);

  try {
    await runTransaction(firestoreDb, async (tx) => {
      const contribSnap = await tx.get(contributionRef);
      if (!contribSnap.exists()) {
        throw new Error('Contribution not found.');
      }
      const contrib = contribSnap.data() || {};
      if (contrib.participantId !== uid) {
        throw new Error('You can only update your own decoration.');
      }
      if (contrib.status !== 'active' || !contrib.ornamentId) {
        throw new Error('Deleted contributions cannot be edited.');
      }

      const safeUpdates = { updatedAt: serverTimestamp() };
      if (Array.isArray(updates?.position)) {
        safeUpdates.position = sanitizeVector3(updates.position, [0, 1.5, 0.8]);
      }
      if (Array.isArray(updates?.rotation)) {
        safeUpdates.rotation = sanitizeVector3(updates.rotation, [0, 0, 0]);
      }
      if (typeof updates?.scale === 'number' && Number.isFinite(updates.scale)) {
        safeUpdates.scale = Math.min(2, Math.max(0.05, Number(updates.scale.toFixed(4))));
      }
      if (typeof updates?.color === 'string') {
        safeUpdates.color = updates.color.slice(0, 24);
      }

      tx.update(doc(treeRef, ORNAMENTS_SUBCOLLECTION, contrib.ornamentId), safeUpdates);
    });

    return { ok: true };
  } catch (err) {
    throw new Error(mapFirestoreContributionError(err, 'Could not update your decoration.'));
  }
}

export async function getContributionStatus({ treeId }) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  const uid = authUser.uid;
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Shared tree ID is required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const [treeSnap, contribSnap] = await Promise.all([
    getDoc(treeRef),
    getDoc(doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, uid)),
  ]);

  if (!treeSnap.exists()) {
    throw new Error('Shared tree not found.');
  }
  const treeData = treeSnap.data() || {};
  const memberIds = Array.isArray(treeData.memberIds) ? treeData.memberIds : [];
  if (treeData.ownerId !== uid && !memberIds.includes(uid)) {
    throw new Error('You are not a member of this shared tree.');
  }

  const usedIds = Array.isArray(treeData.usedContributionUserIds)
    ? treeData.usedContributionUserIds
    : [];
  const contribution = contribSnap.exists() ? contribSnap.data() : null;

  return {
    isMember: true,
    hasUsedSlot: contribSnap.exists() || usedIds.includes(uid),
    status: contribution?.status || 'none',
    contribution,
  };
}

export function subscribeToTreeContributions(treeId, onData, onError) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(
    firestoreDb,
    TREES_COLLECTION,
    treeId,
    CONTRIBUTIONS_SUBCOLLECTION
  );
  const q = query(colRef, orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData?.(
        snap.docs.map((d) => {
          const data = d.data() || {};
          return {
            ...data,
            id: d.id,
            contributionId: data.contributionId || d.id,
            createdAt:
              typeof data.createdAt?.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : data.createdAt || null,
            updatedAt:
              typeof data.updatedAt?.toDate === 'function'
                ? data.updatedAt.toDate().toISOString()
                : data.updatedAt || null,
            deletedAt:
              typeof data.deletedAt?.toDate === 'function'
                ? data.deletedAt.toDate().toISOString()
                : data.deletedAt || null,
          };
        })
      );
    },
    (error) => {
      onError?.(error);
    }
  );
}
