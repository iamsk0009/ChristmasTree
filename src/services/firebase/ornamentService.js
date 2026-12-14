import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from './firebase';
import { trackEvent } from '../analytics';
import { PUBLIC_LEADERBOARD_COLLECTION, TREES_COLLECTION } from './treeService';
import {
  buildPublicLeaderboardPayload,
  sanitizePublicOrnamentDoc,
} from '../../utils/leaderboardHelpers';
import { DECORATION_ITEMS } from '../../data/decorationCatalog';
import {
  getCatalogItemLimit,
  getDecorationCatalogId,
  MAX_ORNAMENTS_PER_TYPE,
  ONE_TYPE_AT_A_TIME_MESSAGE,
  SINGLETON_CATALOG_IDS,
} from '../../utils/contributionRules';
import { commitChunkedBatchOperations } from '../../utils/firestoreBatch';

export const ORNAMENTS_SUBCOLLECTION = 'ornaments';
export const CONTRIBUTIONS_SUBCOLLECTION = 'contributions';
export const TYPE_COUNTS_SUBCOLLECTION = 'typeCounts';

const ALLOWED_CATALOG_IDS = new Set([
  ...DECORATION_ITEMS.map((item) => item.id),
  'lights',
  'topper',
  // Legacy catalog ID aliases
  'star-ornament',
  'crystal-star',
  'candy-cane',
  'gingerbread',
  'snow-globe',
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
export async function getTreeOrnaments(treeId, { limitCount = 500, startAfterDoc = null } = {}) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, ORNAMENTS_SUBCOLLECTION);
  const q = query(
    colRef,
    orderBy('createdAt', 'asc'),
    ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => serializeOrnamentDoc(d.id, d.data()));
}

/**
 * Reads the strictly whitelisted public ornament projection for 3D previews.
 * Never reads raw trees/{treeId}/ornaments or exposes contributor identity.
 */
export async function getPublicLeaderboardOrnaments(treeId, { limitCount = 500 } = {}) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }
  const colRef = collection(
    firestoreDb,
    PUBLIC_LEADERBOARD_COLLECTION,
    treeId,
    ORNAMENTS_SUBCOLLECTION
  );
  const snap = await getDocs(query(colRef, limit(limitCount)));
  return snap.docs
    .map((d) => sanitizePublicOrnamentDoc(d.id, d.data()))
    .filter(Boolean);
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
  const operations = [];

  for (const item of items) {
    if (!item?.id || item?.status === 'deleted') continue;
    nextIds.add(item.id);
    const ref = doc(colRef, item.id);
    operations.push({
      type: 'set',
      ref,
      options: { merge: true },
      data: {
        id: item.id,
        treeId,
        catalogId: item.catalogId || item.type || item.shape || 'classic-bauble',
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
    });
  }

  for (const oldDoc of existingSnap.docs) {
    if (!nextIds.has(oldDoc.id)) {
      operations.push({ type: 'delete', ref: oldDoc.ref });
    }
  }

  if (operations.length > 0) {
    await commitChunkedBatchOperations(
      firestoreDb,
      (db) => writeBatch(db),
      operations
    );
  }
  return nextIds.size;
}

export function subscribeToTreeOrnaments(treeId, onData, onError, { limitCount = 500 } = {}) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, ORNAMENTS_SUBCOLLECTION);
  const q = query(colRef, orderBy('createdAt', 'asc'), limit(limitCount));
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

function sanitizeLightingConfig(raw = {}) {
  return {
    enabled: true,
    style: String(raw.style || 'warm-white').slice(0, 40),
    useCustomColor: Boolean(raw.useCustomColor),
    customColor:
      typeof raw.customColor === 'string'
        ? raw.customColor.slice(0, 24)
        : '#FFF0B8',
    brightness:
      typeof raw.brightness === 'number' && Number.isFinite(raw.brightness)
        ? Math.min(3, Math.max(0.2, Number(raw.brightness.toFixed(3))))
        : 1.15,
    glowIntensity:
      typeof raw.glowIntensity === 'number' && Number.isFinite(raw.glowIntensity)
        ? Math.min(3, Math.max(0.2, Number(raw.glowIntensity.toFixed(3))))
        : 1.4,
    density:
      typeof raw.density === 'number' && Number.isFinite(raw.density)
        ? Math.min(1, Math.max(0.1, Number(raw.density.toFixed(3))))
        : 0.65,
  };
}

function sanitizeTopperConfig(raw = {}) {
  const type = String(raw.type || 'golden-star').slice(0, 40);
  if (!type || type === 'none') {
    throw new Error('Please choose a topper style before contributing.');
  }
  return {
    type,
    color: typeof raw.color === 'string' ? raw.color.slice(0, 24) : '#FACC15',
    scale:
      typeof raw.scale === 'number' && Number.isFinite(raw.scale)
        ? Math.min(2, Math.max(0.4, Number(raw.scale.toFixed(3))))
        : 1,
    rotationY:
      typeof raw.rotationY === 'number' && Number.isFinite(raw.rotationY)
        ? Number(raw.rotationY.toFixed(4))
        : 0,
    glowIntensity:
      typeof raw.glowIntensity === 'number' && Number.isFinite(raw.glowIntensity)
        ? Math.min(3, Math.max(0, Number(raw.glowIntensity.toFixed(3))))
        : 1.2,
  };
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
    throw new Error('Invalid decoration type selected.');
  }

  const base = {
    catalogId,
    decorationType,
    name: String(
      decoration.name ||
        (catalogId === 'lights'
          ? 'Fairy Lights'
          : catalogId === 'topper'
            ? 'Tree Topper'
            : 'Ornament')
    )
      .trim()
      .slice(0, 60),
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

  if (catalogId === 'lights') {
    base.lightingConfig = sanitizeLightingConfig(decoration.lightingConfig || decoration);
  } else if (catalogId === 'topper') {
    base.topperConfig = sanitizeTopperConfig(decoration.topperConfig || decoration);
  }

  return base;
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
      if (!typeCountSnap.exists() && Number(treeData.ornamentCount || 0) > 0) {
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
      if (contribSnap.exists() && contribSnap.data()?.status === 'completed') {
        throw new Error('Your decoration is complete! Your contributions are now locked.');
      }

      if (
        (treeData.lighting?.contributorId === uid &&
          treeData.lighting?.enabled !== false &&
          config.catalogId !== 'lights') ||
        (treeData.topper?.contributorId === uid &&
          treeData.topper?.type &&
          treeData.topper.type !== 'none' &&
          config.catalogId !== 'topper')
      ) {
        throw new Error(ONE_TYPE_AT_A_TIME_MESSAGE);
      }

      const userOrnamentsSnap = await getDocs(
        query(
          collection(treeRef, ORNAMENTS_SUBCOLLECTION),
          where('contributorId', '==', uid)
        )
      );
      const hasDifferentActiveType = userOrnamentsSnap.docs.some((d) => {
        const data = d.data() || {};
        if (data.status === 'deleted') return false;
        const existingCatalogId = getDecorationCatalogId(data);
        return Boolean(existingCatalogId && existingCatalogId !== config.catalogId);
      });
      if (hasDifferentActiveType) {
        throw new Error(ONE_TYPE_AT_A_TIME_MESSAGE);
      }

      const maxLimit = getCatalogItemLimit(config.catalogId);
      const currentTypeCount = typeCountSnap.exists()
        ? Number(typeCountSnap.data()?.count || 0)
        : 0;
      const legacySingletonTaken =
        !typeCountSnap.exists() &&
        ((config.catalogId === 'lights' &&
          (treeData.lighting?.enabled === true ||
            Boolean(treeData.lighting?.contributorId && treeData.lighting?.enabled !== false))) ||
          (config.catalogId === 'topper' &&
            Boolean(treeData.topper?.type && treeData.topper.type !== 'none')));

      if (legacySingletonTaken || currentTypeCount >= maxLimit) {
        if (config.catalogId === 'lights') {
          throw new Error('Lights have already been added to this shared tree (limit: 1).');
        }
        if (config.catalogId === 'topper') {
          throw new Error('A topper has already been added to this shared tree (limit: 1).');
        }
        throw new Error(
          `Maximum ${maxLimit} of this ornament type reached on this tree.`
        );
      }

      const prevActiveCount = contribSnap.exists()
        ? Math.max(0, Number(contribSnap.data()?.activeDecorationCount || 0))
        : 0;
      const nextActiveCount = prevActiveCount + 1;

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
        activeDecorationCount: nextActiveCount,
        status: 'editing',
        createdAt: contribSnap.exists()
          ? contribSnap.data()?.createdAt || serverTimestamp()
          : serverTimestamp(),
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

      const pubRef = doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId);
      const pubSnap =
        treeData.visibility === 'public' &&
        treeData.leaderboardOptIn === true &&
        treeData.countersReconciled === true
          ? await tx.get(pubRef)
          : null;

      if (contribSnap.exists()) {
        tx.update(contributionRef, {
          ornamentId: ornamentRef.id,
          ornamentType: config.decorationType,
          catalogId: config.catalogId,
          decorationConfiguration: config,
          activeDecorationCount: nextActiveCount,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(contributionRef, contributionDoc);
      }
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

      const nextActiveContributorCount =
        prevActiveCount === 0
          ? Math.max(0, Number(treeData.activeContributorCount || 0)) + 1
          : Math.max(0, Number(treeData.activeContributorCount || 0));

      const treeUpdatePayload = {
        usedContributionUserIds: nextUsed,
        contributorIds: nextContribs,
        ornamentCount: Number(treeData.ornamentCount || 0) + 1,
        activeContributorCount: nextActiveContributorCount,
        lastMutationOp: 'add',
        lastMutationOrnamentId: ornamentRef.id,
        lastMutationUid: uid,
        updatedAt: serverTimestamp(),
      };
      if (config.catalogId === 'lights' && config.lightingConfig) {
        treeUpdatePayload.lighting = {
          ...config.lightingConfig,
          enabled: true,
          contributorId: uid,
          contributionId: uid,
          decorationId: ornamentRef.id,
        };
      } else if (config.catalogId === 'topper' && config.topperConfig) {
        treeUpdatePayload.topper = {
          ...config.topperConfig,
          contributorId: uid,
          contributionId: uid,
          decorationId: ornamentRef.id,
        };
      }

      tx.update(treeRef, treeUpdatePayload);

      if (
        pubSnap?.exists() &&
        treeData.visibility === 'public' &&
        treeData.leaderboardOptIn === true &&
        treeData.countersReconciled === true
      ) {
        const pubOrnRef = doc(pubRef, ORNAMENTS_SUBCOLLECTION, ornamentRef.id);
        tx.set(pubOrnRef, sanitizePublicOrnamentDoc(ornamentRef.id, ornamentDoc));
        tx.update(
          pubRef,
          buildPublicLeaderboardPayload(
            treeId,
            { ...treeData, ...treeUpdatePayload },
            serverTimestamp(),
            { projectionReady: pubSnap.data()?.projectionReady !== false }
          )
        );
      }

      const nowIso = new Date().toISOString();
      return {
        ok: true,
        contributionId: uid,
        ornamentId: ornamentRef.id,
        decoration: {
          ...ornamentDoc,
          ...(config.lightingConfig ? { lightingConfig: config.lightingConfig } : {}),
          ...(config.topperConfig ? { topperConfig: config.topperConfig } : {}),
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      };
    });

    const addedDecorationType =
      config.catalogId === 'lights'
        ? 'lights'
        : config.catalogId === 'topper'
          ? 'topper'
          : config.category === 'gifts' || config.shape === 'gift'
            ? 'gift'
            : 'ornament';
    trackEvent('decoration_added', {
      tree_type: 'shared',
      decoration_type: addedDecorationType,
    });

    return result;
  } catch (err) {
    throw new Error(mapFirestoreContributionError(err, 'Could not save your contribution.'));
  }
}

/**
 * Atomically deletes one of a participant's decorations while in 'editing' status
 * and decrements active typeCount to restore available catalog quantity.
 */
export async function removeSharedTreeContribution({ treeId, decorationId = null }) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  const uid = authUser.uid;
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Shared tree ID is required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const contributionRef = doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, uid);

  let removedDecorationType = 'ornament';

  try {
    await runTransaction(firestoreDb, async (tx) => {
      const [treeSnap, contribSnap] = await Promise.all([
        tx.get(treeRef),
        tx.get(contributionRef),
      ]);

      if (!treeSnap.exists()) {
        throw new Error('Shared tree not found.');
      }

      const treeData = treeSnap.data() || {};
      if (contribSnap.exists() && contribSnap.data()?.status === 'completed') {
        throw new Error('Your decoration is complete! Your contributions are now locked.');
      }

      const targetDecorationId = decorationId || contribSnap.data()?.ornamentId || null;
      if (!targetDecorationId || typeof targetDecorationId !== 'string') {
        throw new Error('Decoration ID is required to delete a decoration.');
      }

      const ornamentRef = doc(treeRef, ORNAMENTS_SUBCOLLECTION, targetDecorationId);
      const ornamentSnap = await tx.get(ornamentRef);
      if (!ornamentSnap.exists()) {
        throw new Error('Decoration not found.');
      }

      const ornamentData = ornamentSnap.data() || {};
      const ornContributorId =
        typeof ornamentData.contributorId === 'string' && ornamentData.contributorId.trim()
          ? ornamentData.contributorId.trim()
          : null;
      const isOwner = treeData.ownerId === uid;

      if (!ornContributorId && !isOwner) {
        throw new Error('You can only delete your own decoration.');
      }
      if (ornContributorId && ornContributorId !== uid && !isOwner) {
        throw new Error('You can only delete your own decoration.');
      }

      // Use the catalog ID from the decoration document being deleted.
      const catalogId = ornamentData.catalogId || ornamentData.shape || ornamentData.decorationType;
      removedDecorationType =
        catalogId === 'lights'
          ? 'lights'
          : catalogId === 'topper'
            ? 'topper'
            : ornamentData.category === 'gifts' || ornamentData.shape === 'gift'
              ? 'gift'
              : 'ornament';

      // One-decoration-type-at-a-time check: the decoration being deleted belongs to
      // this participant, so its catalogId IS their active type. Deleting it is always
      // allowed from a type-lock perspective — no cross-type conflict is possible here.
      // The check below guards the edge case where the tree-level lighting/topper fields
      // are owned by this user but the ornament being deleted is a different type,
      // which would indicate a data inconsistency rather than a user action to block.
      if (
        (treeData.lighting?.contributorId === uid &&
          treeData.lighting?.enabled !== false &&
          catalogId !== 'lights') ||
        (treeData.topper?.contributorId === uid &&
          treeData.topper?.type &&
          treeData.topper.type !== 'none' &&
          catalogId !== 'topper')
      ) {
        throw new Error(ONE_TYPE_AT_A_TIME_MESSAGE);
      }

      const userOrnamentsSnap = await getDocs(
        query(
          collection(treeRef, ORNAMENTS_SUBCOLLECTION),
          where('contributorId', '==', uid)
        )
      );
      const hasDifferentActiveType = userOrnamentsSnap.docs.some((d) => {
        const data = d.data() || {};
        if (data.status === 'deleted') return false;
        // Exclude the decoration being deleted from the type-conflict check.
        if (d.id === targetDecorationId) return false;
        const existingCatalogId = getDecorationCatalogId(data);
        return Boolean(existingCatalogId && existingCatalogId !== catalogId);
      });
      if (hasDifferentActiveType) {
        throw new Error(ONE_TYPE_AT_A_TIME_MESSAGE);
      }

      const typeCountRef = catalogId
        ? doc(treeRef, TYPE_COUNTS_SUBCOLLECTION, catalogId)
        : null;
      const targetContribRef = ornContributorId
        ? doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, ornContributorId)
        : null;
      const pubRef = doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId);
      const [typeCountSnap, targetContribSnap, pubSnap] = await Promise.all([
        typeCountRef ? tx.get(typeCountRef) : Promise.resolve(null),
        targetContribRef
          ? ornContributorId === uid
            ? Promise.resolve(contribSnap)
            : tx.get(targetContribRef)
          : Promise.resolve(null),
        treeData.visibility === 'public' &&
        treeData.leaderboardOptIn === true &&
        treeData.countersReconciled === true
          ? tx.get(pubRef)
          : Promise.resolve(null),
      ]);

      tx.delete(ornamentRef);

      if (typeCountRef && typeCountSnap?.exists()) {
        const nextCount = Math.max(0, Number(typeCountSnap.data()?.count || 0) - 1);
        tx.update(typeCountRef, {
          count: nextCount,
          updatedAt: serverTimestamp(),
        });
      }

      const prevActiveCount = targetContribSnap?.exists()
        ? Math.max(0, Number(targetContribSnap.data()?.activeDecorationCount || 0))
        : 0;
      const nextActiveCount = Math.max(0, prevActiveCount - 1);
      if (targetContribRef && targetContribSnap?.exists() && prevActiveCount > 0) {
        tx.update(targetContribRef, {
          activeDecorationCount: nextActiveCount,
          updatedAt: serverTimestamp(),
        });
      }

      const currentActiveContributors = Math.max(0, Number(treeData.activeContributorCount || 0));
      const nextActiveContributorCount =
        ornContributorId && prevActiveCount === 1
          ? Math.max(0, currentActiveContributors - 1)
          : currentActiveContributors;

      const treeUpdateOnDelete = {
        ornamentCount: Math.max(0, Number(treeData.ornamentCount || 0) - 1),
        activeContributorCount: nextActiveContributorCount,
        lastMutationOp: 'delete',
        lastMutationOrnamentId: targetDecorationId,
        lastMutationUid: ornContributorId || null,
        updatedAt: serverTimestamp(),
      };
      if (catalogId === 'lights') {
        treeUpdateOnDelete.lighting = {
          enabled: false,
          style: 'warm-white',
          useCustomColor: false,
          customColor: '#FFF0B8',
          brightness: 1.15,
          glowIntensity: 1.4,
          density: 0.65,
          contributorId: null,
          contributionId: null,
          decorationId: null,
        };
      } else if (catalogId === 'topper') {
        treeUpdateOnDelete.topper = {
          type: 'none',
          color: '#F2C94C',
          scale: 1,
          rotationY: 0,
          glowIntensity: 1.2,
          contributorId: null,
          contributionId: null,
          decorationId: null,
        };
      }

      tx.update(treeRef, treeUpdateOnDelete);

      if (
        pubSnap?.exists() &&
        treeData.visibility === 'public' &&
        treeData.leaderboardOptIn === true &&
        treeData.countersReconciled === true
      ) {
        const pubOrnRef = doc(pubRef, ORNAMENTS_SUBCOLLECTION, targetDecorationId);
        tx.delete(pubOrnRef);
        tx.update(
          pubRef,
          buildPublicLeaderboardPayload(
            treeId,
            { ...treeData, ...treeUpdateOnDelete },
            serverTimestamp(),
            { projectionReady: pubSnap.data()?.projectionReady !== false }
          )
        );
      }
    });

    trackEvent('decoration_removed', {
      tree_type: 'shared',
      decoration_type: removedDecorationType,
    });

    return { ok: true, contributionId: uid, decorationId };
  } catch (err) {
    throw new Error(mapFirestoreContributionError(err, 'Could not remove your decoration.'));
  }
}

export async function updateSharedTreeContribution({ treeId, decorationId = null, updates }) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  const uid = authUser.uid;
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Shared tree ID is required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const contributionRef = doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, uid);

  let removedDecorationType = 'ornament';

  try {
    await runTransaction(firestoreDb, async (tx) => {
      const [treeSnap, contribSnap] = await Promise.all([
        tx.get(treeRef),
        tx.get(contributionRef),
      ]);

      if (!treeSnap.exists()) {
        throw new Error('Shared tree not found.');
      }
      // Fix: define treeData from the tree snapshot before any reference to it.
      const treeData = treeSnap.data() || {};

      if (contribSnap.exists() && contribSnap.data()?.status === 'completed') {
        throw new Error('Your decoration is complete! Your contributions are now locked.');
      }

      const targetOrnamentId = decorationId || contribSnap.data()?.ornamentId;
      if (!targetOrnamentId) {
        throw new Error('Decoration not found.');
      }
      const ornamentRef = doc(treeRef, ORNAMENTS_SUBCOLLECTION, targetOrnamentId);
      const ornamentSnap = await tx.get(ornamentRef);
      if (!ornamentSnap.exists()) {
        throw new Error('Decoration not found.');
      }
      const ornamentData = ornamentSnap.data() || {};
      if (ornamentData.contributorId !== uid) {
        throw new Error('You can only update your own decoration.');
      }

      // Use the catalog ID from the decoration document being updated.
      const catalogId = ornamentData.catalogId || ornamentData.decorationType;

      // One-decoration-type-at-a-time check using the actual catalogId from the document.
      if (
        (treeData.lighting?.contributorId === uid &&
          treeData.lighting?.enabled !== false &&
          catalogId !== 'lights') ||
        (treeData.topper?.contributorId === uid &&
          treeData.topper?.type &&
          treeData.topper.type !== 'none' &&
          catalogId !== 'topper')
      ) {
        throw new Error(ONE_TYPE_AT_A_TIME_MESSAGE);
      }

      const userOrnamentsSnap = await getDocs(
        query(
          collection(treeRef, ORNAMENTS_SUBCOLLECTION),
          where('contributorId', '==', uid)
        )
      );
      const hasDifferentActiveType = userOrnamentsSnap.docs.some((d) => {
        const data = d.data() || {};
        if (data.status === 'deleted') return false;
        const existingCatalogId = getDecorationCatalogId(data);
        return Boolean(existingCatalogId && existingCatalogId !== catalogId);
      });
      if (hasDifferentActiveType) {
        throw new Error(ONE_TYPE_AT_A_TIME_MESSAGE);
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

      tx.update(ornamentRef, safeUpdates);

      const isPublicProjection =
        treeData.visibility === 'public' &&
        treeData.leaderboardOptIn === true &&
        treeData.countersReconciled === true;

      if (isPublicProjection) {
        const pubRef = doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId);
        const pubOrnRef = doc(pubRef, ORNAMENTS_SUBCOLLECTION, targetOrnamentId);
        tx.set(
          pubOrnRef,
          sanitizePublicOrnamentDoc(targetOrnamentId, {
            ...ornamentData,
            ...safeUpdates,
          })
        );
      }

      // catalogId is already resolved above from ornamentData.
      if (catalogId === 'lights' && updates?.lightingConfig) {
        const nextLighting = sanitizeLightingConfig({
          ...(treeSnap.data()?.lighting || {}),
          ...updates.lightingConfig,
        });
        const lightingPatch = {
          lighting: {
            ...nextLighting,
            contributorId: uid,
            contributionId: uid,
            decorationId: targetOrnamentId,
          },
          updatedAt: serverTimestamp(),
        };
        tx.update(treeRef, lightingPatch);
        if (isPublicProjection) {
          tx.set(
            doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId),
            buildPublicLeaderboardPayload(
              treeId,
              { ...treeData, ...lightingPatch },
              serverTimestamp()
            )
          );
        }
      } else if (catalogId === 'topper' && updates?.topperConfig) {
        const nextTopper = sanitizeTopperConfig({
          ...(treeSnap.data()?.topper || {}),
          ...updates.topperConfig,
        });
        const topperPatch = {
          topper: {
            ...nextTopper,
            contributorId: uid,
            contributionId: uid,
            decorationId: targetOrnamentId,
          },
          updatedAt: serverTimestamp(),
        };
        tx.update(treeRef, topperPatch);
        if (isPublicProjection) {
          tx.set(
            doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId),
            buildPublicLeaderboardPayload(
              treeId,
              { ...treeData, ...topperPatch },
              serverTimestamp()
            )
          );
        }
      }
    });

    return { ok: true };
  } catch (err) {
    throw new Error(mapFirestoreContributionError(err, 'Could not update your decoration.'));
  }
}

/**
 * Permanently locks a participant's shared tree decorations by transitioning
 * contributions/{uid}.status to 'completed' (one-way, enforced by Firestore rules).
 */
export async function finishSharedTreeContribution({ treeId }) {
  assertDbReady();
  const authUser = assertVerifiedAuth();
  const uid = authUser.uid;
  const actorName = authUser.displayName || authUser.email || 'Friend';
  const actorPhoto = authUser.photoURL || null;
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Shared tree ID is required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const contributionRef = doc(treeRef, CONTRIBUTIONS_SUBCOLLECTION, uid);

  let removedDecorationType = 'ornament';

  try {
    await runTransaction(firestoreDb, async (tx) => {
      const [treeSnap, contribSnap] = await Promise.all([
        tx.get(treeRef),
        tx.get(contributionRef),
      ]);
      if (!treeSnap.exists()) {
        throw new Error('Shared tree not found.');
      }
      const treeData = treeSnap.data() || {};
      const memberIds = Array.isArray(treeData.memberIds) ? treeData.memberIds : [];
      if (treeData.ownerId !== uid && !memberIds.includes(uid)) {
        throw new Error('You must be a member of this shared tree.');
      }
      if (contribSnap.exists() && contribSnap.data()?.status === 'completed') {
        throw new Error('Your decoration is already complete and locked.');
      }

      const pubRef = doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId);
      const pubSnap =
        treeData.visibility === 'public' &&
        treeData.leaderboardOptIn === true &&
        treeData.countersReconciled === true
          ? await tx.get(pubRef)
          : null;

      if (contribSnap.exists()) {
        tx.update(contributionRef, {
          status: 'completed',
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(contributionRef, {
          contributionId: uid,
          treeId,
          participantId: uid,
          participantName: actorName,
          participantPhotoUrl: actorPhoto,
          activeDecorationCount: 0,
          status: 'completed',
          completedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    trackEvent('finish_decoration', {
      tree_type: 'shared',
    });

    return {
      ok: true,
      contributionId: uid,
      status: 'completed',
      completedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw new Error(
      mapFirestoreContributionError(err, 'Could not finalize your decoration.')
    );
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

  const contribution = contribSnap.exists() ? contribSnap.data() : null;
  const isCompleted = contribution?.status === 'completed';

  return {
    isMember: true,
    isCompleted,
    hasUsedSlot: isCompleted,
    status: contribution?.status || 'editing',
    contribution,
  };
}

export function subscribeToTreeContributions(treeId, onData, onError, { limitCount = 200 } = {}) {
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
  const q = query(colRef, orderBy('createdAt', 'asc'), limit(limitCount));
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
