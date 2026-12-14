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
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from './firebase';
import { trackEvent } from '../analytics';
import {
  sanitizeFirestorePayload,
  sanitizeTreeConfiguration,
} from '../../utils/firestoreSanitizer';
import { commitChunkedBatchOperations } from '../../utils/firestoreBatch';
import {
  buildPublicLeaderboardPayload,
  isEligiblePublicLeaderboardTree,
  rankLeaderboardTrees,
  sanitizePublicOrnamentDoc,
  serializePublicLeaderboardTree,
} from '../../utils/leaderboardHelpers';

export const TREES_COLLECTION = 'trees';
export const MEMBERS_SUBCOLLECTION = 'members';
export const SHARE_LINKS_COLLECTION = 'shareLinks';
export const PUBLIC_LEADERBOARD_COLLECTION = 'publicLeaderboard';

export function generateShareToken(length = 16) {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  }
  return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

function buildShareSlug(name) {
  const slug = String(name || 'tree')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 20);
  return `${slug || 'tree'}-${generateShareToken(12)}`;
}

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

export function serializeTreeDoc(id, data) {
  if (!data) return null;
  const toIso = (val) => {
    if (!val) return null;
    if (typeof val?.toDate === 'function') return val.toDate().toISOString();
    if (typeof val === 'string') return val;
    return null;
  };
  const toMs = (val) => {
    if (!val) return 0;
    if (typeof val?.toMillis === 'function') return val.toMillis();
    if (typeof val === 'string') return Date.parse(val) || 0;
    return 0;
  };

  return {
    ...data,
    id,
    countersReconciled: data.countersReconciled === true,
    activeContributorCount:
      typeof data.activeContributorCount === 'number' && Number.isFinite(data.activeContributorCount)
        ? data.activeContributorCount
        : null,
    leaderboardOptIn:
      data.visibility === 'public' &&
      data.leaderboardOptIn === true &&
      data.countersReconciled === true,
    previewVersion:
      typeof data.previewVersion === 'number' ? data.previewVersion : 0,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    previewUpdatedAt: toIso(data.previewUpdatedAt),
    updatedTs: toMs(data.updatedAt) || toMs(data.createdAt) || Date.now(),
  };
}

export async function createTreeDocument(ownerUid, treeInput) {
  assertDbReady();
  if (!ownerUid || typeof ownerUid !== 'string') {
    throw new Error('Authenticated owner UID is required to create a tree.');
  }
  const treeName = String(
    treeInput?.treeName || treeInput?.groupName || treeInput?.name || 'My Christmas Tree'
  ).trim();
  if (!treeName) {
    throw new Error('Tree name is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION);
  const docRef = treeInput?.id ? doc(colRef, treeInput.id) : doc(colRef);
  const visibility = treeInput?.visibility === 'public' ? 'public' : 'private';
  const isShared = Boolean(treeInput?.isShared ?? false);

  const payload = {
    id: docRef.id,
    shareId: treeInput?.shareId || docRef.id,
    ownerId: ownerUid,
    ownerName: String(treeInput?.ownerName || 'Owner').trim(),
    treeName: treeName.slice(0, 60),
    groupName: treeName.slice(0, 60),
    treeType: treeInput?.treeType || treeInput?.treeConfiguration?.type || 'classic',
    isShared,
    visibility,
    published: visibility === 'public',
    leaderboardOptIn: false,
    themeId: treeInput?.themeId || treeInput?.environment?.preset || 'classic-red',
    themeLabel: treeInput?.themeLabel || 'Classic Red & Gold',
    environment: treeInput?.environment || {
      preset: treeInput?.themeId || 'classic-red',
      snowfallEnabled: false,
    },
    treeConfiguration: sanitizeTreeConfiguration(treeInput?.treeConfiguration, {
      includeDefaults: true,
    }),
    topper: treeInput?.topper || {
      type: 'none',
      color: '#FACC15',
      colorModified: false,
      scale: 1,
      rotationY: 0,
      glowIntensity: 1.2,
    },
    lighting: treeInput?.lighting || {
      enabled: false,
      style: 'warm-white',
      customColor: '#FFF3D6',
      useCustomColor: false,
      brightness: 1.0,
      glowIntensity: 1.35,
      density: 0.75,
    },
    memberIds: [ownerUid],
    contributorIds: [],
    usedContributionUserIds: [],
    activeContributorCount: 0,
    countersReconciled: true,
    ornamentCount:
      typeof treeInput?.ornamentCount === 'number' && Number.isFinite(treeInput.ornamentCount)
        ? Math.max(0, Math.floor(treeInput.ornamentCount))
        : 0,
    previewImageUrl: treeInput?.previewImageUrl || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const sanitizedPayload = sanitizeFirestorePayload(payload);
  await setDoc(docRef, sanitizedPayload);
  if (!isShared) {
    trackEvent('create_personal_tree', {
      tree_type: 'personal',
      visibility,
    });
  }
  return {
    ...sanitizedPayload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    updatedTs: Date.now(),
  };
}

export async function getTreeById(treeId) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }
  const ref = doc(firestoreDb, TREES_COLLECTION, treeId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return serializeTreeDoc(snap.id, snap.data());
}

export async function getUserTrees(uid, { limitCount = 100 } = {}) {
  assertDbReady();
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION);
  const ownedQuery = query(colRef, where('ownerId', '==', uid), limit(limitCount));
  const memberQuery = query(colRef, where('memberIds', 'array-contains', uid), limit(limitCount));

  const [ownedSnap, memberSnap] = await Promise.all([
    getDocs(ownedQuery),
    getDocs(memberQuery),
  ]);

  const byId = new Map();
  ownedSnap.forEach((d) => byId.set(d.id, serializeTreeDoc(d.id, d.data())));
  memberSnap.forEach((d) => byId.set(d.id, serializeTreeDoc(d.id, d.data())));
  return Array.from(byId.values());
}

export async function getUserPersonalTrees(uid, { limitCount = 100, startAfterDoc = null } = {}) {
  assertDbReady();
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION);
  const constraints = [
    where('ownerId', '==', uid),
    where('isShared', '==', false),
    ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
    limit(limitCount),
  ];
  const q = query(colRef, ...constraints);
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => serializeTreeDoc(d.id, d.data()))
    .sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
}

export function subscribeToUserPersonalTrees(uid, onData, onError, { limitCount = 100 } = {}) {
  if (!isFirebaseConfigured || !firestoreDb || !uid) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, TREES_COLLECTION);
  const q = query(
    colRef,
    where('ownerId', '==', uid),
    where('isShared', '==', false),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => serializeTreeDoc(d.id, d.data()))
        .sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
      onData?.(list);
    },
    (error) => {
      onError?.(error);
    }
  );
}

/**
 * Updates owner-editable tree fields.
 * Protected fields (ownerId, memberIds, contributorIds, usedContributionUserIds)
 * are stripped and must never be modified directly by clients.
 */
export async function updateTreeDocument(treeId, updates) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }

  const allowed = {};
  const nextName = updates?.treeName || updates?.groupName;
  if (typeof nextName === 'string' && nextName.trim()) {
    const trimmed = nextName.trim().slice(0, 60);
    allowed.treeName = trimmed;
    allowed.groupName = trimmed;
  }
  if (typeof updates?.treeType === 'string') allowed.treeType = updates.treeType;
  if (updates?.visibility === 'public' || updates?.visibility === 'private') {
    allowed.visibility = updates.visibility;
    allowed.published = updates.visibility === 'public';
    if (updates.visibility === 'private') {
      allowed.leaderboardOptIn = false;
    }
  }
  if (typeof updates?.themeId === 'string') allowed.themeId = updates.themeId;
  if (typeof updates?.themeLabel === 'string') allowed.themeLabel = updates.themeLabel;
  if (updates?.environment && typeof updates.environment === 'object') {
    allowed.environment = updates.environment;
  }
  if (updates?.treeConfiguration && typeof updates.treeConfiguration === 'object') {
    const cleanedConfig = sanitizeTreeConfiguration(updates.treeConfiguration, {
      includeDefaults: false,
    });
    if (Object.keys(cleanedConfig).length > 0) {
      allowed.treeConfiguration = cleanedConfig;
    }
  }
  if (updates?.topper && typeof updates.topper === 'object') {
    allowed.topper = sanitizeFirestorePayload(updates.topper);
  }
  if (updates?.lighting && typeof updates.lighting === 'object') {
    allowed.lighting = sanitizeFirestorePayload(updates.lighting);
  }
  if (typeof updates?.previewImageUrl === 'string' || updates?.previewImageUrl === null) {
    allowed.previewImageUrl = updates.previewImageUrl;
  }
  if (typeof updates?.ornamentCount === 'number' && Number.isFinite(updates.ornamentCount)) {
    allowed.ornamentCount = Math.max(0, Math.floor(updates.ornamentCount));
  }

  const sanitizedAllowed = sanitizeFirestorePayload(allowed);
  if (!sanitizedAllowed || Object.keys(sanitizedAllowed).length === 0) {
    throw new Error('No valid tree fields provided for update.');
  }

  sanitizedAllowed.updatedAt = serverTimestamp();
  const ref = doc(firestoreDb, TREES_COLLECTION, treeId);
  await updateDoc(ref, sanitizedAllowed);
  return {
    id: treeId,
    ...sanitizedAllowed,
    updatedAt: new Date().toISOString(),
    updatedTs: Date.now(),
  };
}

export async function deleteTreeDocument(treeId) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }
  const ref = doc(firestoreDb, TREES_COLLECTION, treeId);
  await deleteDoc(ref);
  return true;
}

export async function deletePersonalTreeWithOrnaments(treeId) {
  assertDbReady();
  if (!treeId || typeof treeId !== 'string') {
    throw new Error('Tree ID is required.');
  }
  const ornCol = collection(firestoreDb, TREES_COLLECTION, treeId, 'ornaments');
  const [ornSnap, previewSnap] = await Promise.all([
    getDocs(ornCol),
    getDoc(doc(firestoreDb, 'treePreviews', treeId)).catch(() => null),
  ]);
  const deleteOps = ornSnap.docs.map((d) => ({
    type: 'delete',
    ref: d.ref,
  }));
  if (previewSnap && previewSnap.exists()) {
    deleteOps.push({ type: 'delete', ref: previewSnap.ref });
  }
  if (deleteOps.length > 0) {
    await commitChunkedBatchOperations(
      firestoreDb,
      (db) => writeBatch(db),
      deleteOps
    );
  }
  await deleteDoc(doc(firestoreDb, TREES_COLLECTION, treeId));
  return true;
}

export function subscribeToTree(treeId, onData, onError) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.(null);
    return () => {};
  }
  const ref = doc(firestoreDb, TREES_COLLECTION, treeId);
  return onSnapshot(
    ref,
    (snap) => {
      onData?.(snap.exists() ? serializeTreeDoc(snap.id, snap.data()) : null);
    },
    (error) => {
      onError?.(error);
    }
  );
}

// ---------------------------------------------------------------------------
// Phase 5: Shared Trees, Membership & Real-time Collaboration
// ---------------------------------------------------------------------------

const THEME_DEFAULTS = {
  'winter-snow': {
    label: 'Winter Snow',
    foliageColor: '#1C4D3E',
    colorModified: true,
    frostAmount: 0.82,
    lighting: {
      enabled: false,
      style: 'cool-white',
      colors: ['#E0F2FE', '#BAE6FD'],
      color: '#BAE6FD',
      brightness: 1.6,
    },
  },
  'golden-glow': {
    label: 'Golden Glow',
    foliageColor: '#1E5631',
    colorModified: true,
    frostAmount: 0.08,
    lighting: {
      enabled: false,
      style: 'golden-glow',
      colors: ['#FFD166', '#F59E0B'],
      color: '#FFD166',
      brightness: 1.7,
    },
  },
  'candy-land': {
    label: 'Candy Land',
    foliageColor: '#1F6342',
    colorModified: true,
    frostAmount: 0.14,
    lighting: {
      enabled: false,
      style: 'festive-multi',
      colors: ['#F43F5E', '#38BDF8', '#FACC15'],
      color: '#F43F5E',
      brightness: 1.5,
    },
  },
  'classic-red': {
    label: 'Classic Red & Gold',
    foliageColor: '#176B38',
    colorModified: true,
    frostAmount: 0.05,
    lighting: {
      enabled: false,
      style: 'warm-white',
      colors: ['#FFF4D6', '#FDE68A'],
      color: '#FFF4D6',
      brightness: 1.5,
    },
  },
};

export function serializeSharedTreeForRedux(docId, data = {}, ornaments = null, membersOverride = null) {
  const base = serializeTreeDoc(docId, data);
  const rawMembers = Array.isArray(membersOverride)
    ? membersOverride
    : Array.isArray(data.members)
      ? data.members
      : [];

  const members =
    rawMembers.length > 0
      ? rawMembers.map((m) => ({
          id: m.id || m.uid,
          uid: m.uid || m.id,
          name: m.name || 'Friend',
          email: m.email || null,
          role: m.role || (m.id === base.ownerId ? 'owner' : 'member'),
          joinedAt: m.joinedAt || base.createdAt || new Date().toISOString(),
        }))
      : [
          {
            id: base.ownerId,
            uid: base.ownerId,
            name: base.ownerName || 'Owner',
            role: 'owner',
            joinedAt: base.createdAt || new Date().toISOString(),
          },
        ];

  const decorations = Array.isArray(ornaments)
    ? ornaments
    : Array.isArray(data.decorations)
      ? data.decorations
      : [];

  const contributorIds = Array.isArray(data.contributorIds)
    ? data.contributorIds
    : decorations.map((d) => d.contributorId).filter(Boolean);

  const usedContributionUserIds = Array.isArray(data.usedContributionUserIds)
    ? data.usedContributionUserIds
    : [...contributorIds];

  return {
    ...base,
    id: docId,
    sharedTreeId: docId,
    shareId: data.shareId || docId,
    shareLinkEnabled: data.shareLinkEnabled !== false,
    groupName: data.groupName || data.treeName || 'Shared Christmas Tree',
    treeName: data.treeName || data.groupName || 'Shared Christmas Tree',
    isShared: true,
    visibility: data.visibility === 'public' ? 'public' : 'private',
    published: data.visibility === 'public',
    countersReconciled: data.countersReconciled === true,
    activeContributorCount:
      typeof data.activeContributorCount === 'number' && Number.isFinite(data.activeContributorCount)
        ? data.activeContributorCount
        : null,
    leaderboardOptIn:
      data.visibility === 'public' &&
      data.leaderboardOptIn === true &&
      data.countersReconciled === true,
    linkedFromPersonal: Boolean(data.linkedFromPersonal),
    sourcePersonalTreeId: data.sourcePersonalTreeId || null,
    memberIds: Array.isArray(data.memberIds) ? data.memberIds : [base.ownerId].filter(Boolean),
    members,
    contributors: contributorIds,
    contributorIds,
    usedContributionUserIds,
    decorations,
    wishDecorations: Array.isArray(data.wishDecorations) ? data.wishDecorations : [],
    previewVersion:
      typeof data.previewVersion === 'number' ? data.previewVersion : 0,
    lastUpdated: 'Synced',
  };
}

/**
 * Creates a brand-new bare shared Christmas tree in Firestore.
 * New shared trees always start with 0 ornaments, 0 gifts, and no topper.
 */
export async function createSharedTree({
  ownerId,
  ownerName,
  ownerEmail = null,
  groupName,
  themeId = 'classic-red',
  themeLabel,
  visibility = 'private',
  treeConfiguration = null,
  decorations = [],
  topper = null,
  lighting = null,
  environment = null,
  linkedFromPersonal = false,
  sourcePersonalTreeId = null,
}) {
  assertDbReady();
  if (!ownerId || typeof ownerId !== 'string') {
    throw new Error('Authenticated owner UID is required to create a shared tree.');
  }
  const trimmedName = String(groupName || '').trim().slice(0, 60);
  if (!trimmedName) {
    throw new Error('Tree name is required.');
  }

  const themeDef = THEME_DEFAULTS[themeId] || THEME_DEFAULTS['classic-red'];
  const resolvedThemeLabel = themeLabel || themeDef.label;
  const resolvedVisibility = visibility === 'public' ? 'public' : 'private';
  const shareId = buildShareSlug(trimmedName);
  const shareToken = generateShareToken(20);
  const treeRef = doc(collection(firestoreDb, TREES_COLLECTION));
  const nowIso = new Date().toISOString();

  const initialMember = {
    id: ownerId,
    uid: ownerId,
    name: ownerName || 'You',
    email: ownerEmail || null,
    role: 'owner',
    joinedAt: nowIso,
  };

  const resolvedTopper = sanitizeFirestorePayload(
    topper && typeof topper === 'object'
      ? {
          type: topper.type || 'none',
          color: topper.color || '#FFD700',
          scale: typeof topper.scale === 'number' ? topper.scale : 1,
          ...(typeof topper.rotationY === 'number' ? { rotationY: topper.rotationY } : {}),
          ...(typeof topper.glowIntensity === 'number'
            ? { glowIntensity: topper.glowIntensity }
            : {}),
        }
      : { type: 'none', color: '#FFD700', scale: 1 }
  );
  const resolvedLighting = sanitizeFirestorePayload(lighting || themeDef.lighting);

  const initialOrnamentDocs = [];
  const typeCountMap = new Map();
  if (Array.isArray(decorations)) {
    decorations.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const catalogId = String(
        raw.catalogId || raw.type || raw.shape || raw.decorationType || 'classic-bauble'
      ).trim();
      if (!catalogId || catalogId === 'lights' || catalogId === 'topper') return;
      const currentCount = typeCountMap.get(catalogId) || 0;
      if (currentCount >= 5) return;
      typeCountMap.set(catalogId, currentCount + 1);

      const ornamentRef = doc(collection(firestoreDb, TREES_COLLECTION, treeRef.id, 'ornaments'));
      const shape = raw.shape || raw.decorationType || 'bauble';
      initialOrnamentDocs.push({
        ref: ornamentRef,
        data: sanitizeFirestorePayload({
          id: ornamentRef.id,
          decorationId: ornamentRef.id,
          treeId: treeRef.id,
          sharedTreeId: treeRef.id,
          catalogId,
          decorationType: raw.decorationType || shape,
          shape,
          category: raw.category || (shape === 'gift' ? 'gifts' : 'balls'),
          name: String(raw.name || 'Ornament').slice(0, 60),
          color: typeof raw.color === 'string' ? raw.color.slice(0, 24) : '#D92626',
          position: Array.isArray(raw.position) ? raw.position : [0, 1.5, 0.8],
          rotation: Array.isArray(raw.rotation) ? raw.rotation : [0, 0, 0],
          scale: typeof raw.scale === 'number' && Number.isFinite(raw.scale) ? raw.scale : 0.16,
          metalness: typeof raw.metalness === 'number' ? raw.metalness : 0.45,
          roughness: typeof raw.roughness === 'number' ? raw.roughness : 0.25,
          isInitialDecoration: true,
          contributorId: null,
          contributionId: null,
          contributorName: null,
          status: 'active',
          orderIndex: idx,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        localSerialized: {
          id: ornamentRef.id,
          decorationId: ornamentRef.id,
          treeId: treeRef.id,
          sharedTreeId: treeRef.id,
          catalogId,
          decorationType: raw.decorationType || shape,
          shape,
          category: raw.category || (shape === 'gift' ? 'gifts' : 'balls'),
          name: String(raw.name || 'Ornament').slice(0, 60),
          color: typeof raw.color === 'string' ? raw.color.slice(0, 24) : '#D92626',
          position: Array.isArray(raw.position) ? raw.position : [0, 1.5, 0.8],
          rotation: Array.isArray(raw.rotation) ? raw.rotation : [0, 0, 0],
          scale: typeof raw.scale === 'number' && Number.isFinite(raw.scale) ? raw.scale : 0.16,
          metalness: typeof raw.metalness === 'number' ? raw.metalness : 0.45,
          roughness: typeof raw.roughness === 'number' ? raw.roughness : 0.25,
          isInitialDecoration: true,
          contributorId: null,
          contributionId: null,
          contributorName: null,
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      });
    });
  }

  if (resolvedLighting?.enabled === true) {
    typeCountMap.set('lights', 1);
  }
  if (resolvedTopper?.type && resolvedTopper.type !== 'none') {
    typeCountMap.set('topper', 1);
  }

  // Preserve starting appearance & decorations without consuming any contribution slots.
  const payload = {
    ownerId,
    ownerName: ownerName || 'You',
    isShared: true,
    visibility: resolvedVisibility,
    published: resolvedVisibility === 'public',
    leaderboardOptIn: false,
    linkedFromPersonal: Boolean(linkedFromPersonal),
    sourcePersonalTreeId:
      typeof sourcePersonalTreeId === 'string' && sourcePersonalTreeId.trim()
        ? sourcePersonalTreeId.trim()
        : null,
    groupName: trimmedName,
    treeName: trimmedName,
    shareId,
    shareToken,
    shareLinkEnabled: true,
    treeType: treeConfiguration?.type || 'classic',
    themeId,
    themeLabel: resolvedThemeLabel,
    environment: environment || {
      preset: themeId,
      snowfallEnabled: themeId === 'winter-snow',
    },
    treeConfiguration: sanitizeTreeConfiguration(
      {
        type: 'classic',
        styleId: 'classic-tree',
        color: themeDef.foliageColor,
        colorModified: themeDef.colorModified,
        trunkColor: '#4e3524',
        trunkColorModified: false,
        scale: 1,
        widthScale: 1,
        frostAmount: themeDef.frostAmount,
        branchDensity: 1,
        showTrunk: true,
        rotationY: 0,
        ...(treeConfiguration || {}),
      },
      { includeDefaults: true }
    ),
    topper: resolvedTopper,
    lighting: resolvedLighting,
    ornamentCount: initialOrnamentDocs.length,
    activeContributorCount: 0,
    countersReconciled: true,
    memberIds: [ownerId],
    members: [initialMember],
    contributorIds: [],
    usedContributionUserIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const sanitizedSharedPayload = sanitizeFirestorePayload(payload);
  const batch = writeBatch(firestoreDb);
  batch.set(treeRef, sanitizedSharedPayload);
  batch.set(
    doc(firestoreDb, TREES_COLLECTION, treeRef.id, MEMBERS_SUBCOLLECTION, ownerId),
    {
      uid: ownerId,
      id: ownerId,
      name: ownerName || 'You',
      email: ownerEmail || null,
      role: 'owner',
      joinedAt: serverTimestamp(),
      invitedBy: ownerId,
    }
  );
  batch.set(doc(firestoreDb, SHARE_LINKS_COLLECTION, shareId), {
    token: shareId,
    shareId,
    shareToken,
    treeId: treeRef.id,
    groupName: trimmedName,
    ownerId,
    ownerName: ownerName || 'You',
    themeId,
    themeLabel: resolvedThemeLabel,
    visibility: resolvedVisibility,
    active: true,
    createdAt: serverTimestamp(),
  });
  for (const [catalogId, count] of typeCountMap.entries()) {
    batch.set(
      doc(firestoreDb, TREES_COLLECTION, treeRef.id, 'typeCounts', catalogId),
      {
        catalogId,
        count,
        updatedAt: serverTimestamp(),
      }
    );
  }
  for (const item of initialOrnamentDocs) {
    batch.set(item.ref, item.data);
  }
  await batch.commit();

  trackEvent('create_shared_tree', {
    tree_type: 'shared',
    visibility: resolvedVisibility,
  });

  return serializeSharedTreeForRedux(
    treeRef.id,
    {
      ...payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    initialOrnamentDocs.map((item) => item.localSerialized)
  );
}

function serializeMemberDoc(id, data = {}) {
  return {
    id,
    uid: data.uid || id,
    name: data.name || 'Friend',
    email: data.email || null,
    photoURL: data.photoURL || null,
    role: data.role || 'member',
    hasContributed: Boolean(data.hasContributed),
    contributionStatus: data.contributionStatus || null,
    ornamentPreview: data.ornamentPreview || null,
    contributedAt:
      typeof data.contributedAt?.toDate === 'function'
        ? data.contributedAt.toDate().toISOString()
        : data.contributedAt || null,
    joinedAt:
      typeof data.joinedAt?.toDate === 'function'
        ? data.joinedAt.toDate().toISOString()
        : data.joinedAt || new Date().toISOString(),
  };
}

export async function getTreeMembers(treeId, { limitCount = 100, startAfterDoc = null } = {}) {
  assertDbReady();
  if (!treeId) return [];
  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, MEMBERS_SUBCOLLECTION);
  const q = query(
    colRef,
    ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => serializeMemberDoc(d.id, d.data()));
}

export function subscribeToTreeMembers(treeId, onData, onError, { limitCount = 100 } = {}) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, TREES_COLLECTION, treeId, MEMBERS_SUBCOLLECTION);
  const q = query(colRef, limit(limitCount));
  return onSnapshot(
    q,
    (snap) => {
      onData?.(snap.docs.map((d) => serializeMemberDoc(d.id, d.data())));
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function getSharedTreeByShareIdOrToken(shareIdOrToken) {
  assertDbReady();
  if (!shareIdOrToken || typeof shareIdOrToken !== 'string') return null;

  let sawPermissionDenied = false;

  // Prefer shareLinks/{shareId} mapping for verified users
  if (firebaseAuth?.currentUser?.emailVerified) {
    try {
      const linkSnap = await getDoc(
        doc(firestoreDb, SHARE_LINKS_COLLECTION, shareIdOrToken)
      );
      if (linkSnap.exists()) {
        const linkData = linkSnap.data() || {};
        if (linkData.active !== true || !linkData.treeId) {
          return null;
        }
        const treeSnap = await getDoc(
          doc(firestoreDb, TREES_COLLECTION, linkData.treeId)
        ).catch(() => null);
        if (treeSnap?.exists() && treeSnap.data()?.isShared === true) {
          const treeData = treeSnap.data();
          if (
            treeData.shareLinkEnabled === false ||
            (treeData.shareId && treeData.shareId !== shareIdOrToken)
          ) {
            return null;
          }
          return serializeSharedTreeForRedux(treeSnap.id, treeData);
        }
        // Non-member public fallback via strictly whitelisted projection or minimal shareLink metadata
        const pubSnap = await getDoc(
          doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, linkData.treeId)
        ).catch(() => null);
        if (pubSnap?.exists()) {
          return serializePublicLeaderboardTree(pubSnap.id, pubSnap.data());
        }
        if (linkData.visibility === 'public') {
          return {
            id: linkData.treeId,
            sharedTreeId: linkData.treeId,
            shareId: linkData.shareId || shareIdOrToken,
            groupName: linkData.groupName || 'Shared Christmas Tree',
            treeName: linkData.groupName || 'Shared Christmas Tree',
            ownerName: linkData.ownerName || 'Host',
            themeId: linkData.themeId || 'classic-red',
            themeLabel: linkData.themeLabel || 'Classic Red & Gold',
            visibility: 'public',
            isShared: true,
            isPublicProjection: true,
            decorations: [],
          };
        }
        return null;
      }
    } catch (err) {
      if (err?.code === 'permission-denied') {
        sawPermissionDenied = true;
      }
    }
  }

  try {
    const directSnap = await getDoc(doc(firestoreDb, TREES_COLLECTION, shareIdOrToken));
    if (directSnap.exists() && directSnap.data()?.isShared === true) {
      return serializeSharedTreeForRedux(directSnap.id, directSnap.data());
    }
  } catch (err) {
    if (err?.code === 'permission-denied') {
      sawPermissionDenied = true;
    }
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION);
  try {
    const byShareId = await getDocs(
      query(
        colRef,
        where('isShared', '==', true),
        where('shareId', '==', shareIdOrToken),
        limit(1)
      )
    );
    if (!byShareId.empty) {
      const d = byShareId.docs[0];
      return serializeSharedTreeForRedux(d.id, d.data());
    }
  } catch (err) {
    if (err?.code === 'permission-denied') {
      sawPermissionDenied = true;
    } else {
      throw err;
    }
  }

  if (sawPermissionDenied) {
    // Non-members on /tree/:shareId may inspect opted-in public trees via publicLeaderboard
    const pubByShare = await getDocs(
      query(
        collection(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION),
        where('shareId', '==', shareIdOrToken),
        limit(1)
      )
    ).catch(() => null);
    if (pubByShare && !pubByShare.empty) {
      const pubDoc = pubByShare.docs[0];
      return serializePublicLeaderboardTree(pubDoc.id, pubDoc.data());
    }
    const pubById = await getDoc(
      doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, shareIdOrToken)
    ).catch(() => null);
    if (pubById?.exists()) {
      return serializePublicLeaderboardTree(pubById.id, pubById.data());
    }

    const deniedErr = new Error('Missing or insufficient permissions.');
    deniedErr.code = 'permission-denied';
    throw deniedErr;
  }

  return null;
}

export async function getUserSharedTrees(uid, { limitCount = 100, startAfterDoc = null } = {}) {
  assertDbReady();
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }
  const q = query(
    collection(firestoreDb, TREES_COLLECTION),
    where('memberIds', 'array-contains', uid),
    where('isShared', '==', true),
    ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => serializeSharedTreeForRedux(d.id, d.data()))
    .sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
}

export function subscribeToUserSharedTrees(uid, onData, onError, { limitCount = 100 } = {}) {
  if (!isFirebaseConfigured || !firestoreDb || !uid) {
    onData?.([]);
    return () => {};
  }
  const q = query(
    collection(firestoreDb, TREES_COLLECTION),
    where('memberIds', 'array-contains', uid),
    where('isShared', '==', true),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const trees = snap.docs
        .map((d) => serializeSharedTreeForRedux(d.id, d.data()))
        .sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
      onData?.(trees);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function updateSharedTreeMetadata(treeId, actorId, updates = {}) {
  assertDbReady();
  if (!treeId || !actorId) {
    throw new Error('Tree ID and owner UID are required.');
  }
  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const snap = await getDoc(treeRef);
  if (!snap.exists()) throw new Error('Shared tree not found.');
  const currentData = snap.data() || {};
  if (currentData.ownerId !== actorId) {
    throw new Error('Only the tree owner can update this shared tree.');
  }

  const nextVisibility =
    updates.visibility === 'private' || updates.visibility === 'public'
      ? updates.visibility
      : currentData.visibility === 'public'
        ? 'public'
        : 'private';

  const allowed = {};
  if (typeof updates.groupName === 'string' && updates.groupName.trim()) {
    const trimmed = updates.groupName.trim().slice(0, 60);
    allowed.groupName = trimmed;
    allowed.treeName = trimmed;
  }
  if (updates.visibility === 'private' || updates.visibility === 'public') {
    allowed.visibility = updates.visibility;
    allowed.published = updates.visibility === 'public';
    if (updates.visibility === 'private') {
      allowed.leaderboardOptIn = false;
    }
  }
  if (typeof updates.leaderboardOptIn === 'boolean') {
    if (updates.leaderboardOptIn === true && nextVisibility !== 'public') {
      throw new Error('Public leaderboard participation requires the tree visibility to be public.');
    }
    if (updates.leaderboardOptIn === true && currentData.countersReconciled !== true) {
      throw new Error('This shared tree must have verified counters before joining the public leaderboard.');
    }
    allowed.leaderboardOptIn = updates.leaderboardOptIn;
  }
  if (updates.treeConfiguration && typeof updates.treeConfiguration === 'object') {
    const cleanedConfig = sanitizeTreeConfiguration(updates.treeConfiguration, {
      includeDefaults: false,
    });
    if (Object.keys(cleanedConfig).length > 0) {
      allowed.treeConfiguration = cleanedConfig;
    }
  }
  if (updates.topper && typeof updates.topper === 'object') {
    allowed.topper = sanitizeFirestorePayload(updates.topper);
  }
  if (updates.lighting && typeof updates.lighting === 'object') {
    allowed.lighting = sanitizeFirestorePayload(updates.lighting);
  }
  if (typeof updates.themeId === 'string') allowed.themeId = updates.themeId;
  if (typeof updates.themeLabel === 'string') allowed.themeLabel = updates.themeLabel;

  const sanitizedAllowed = sanitizeFirestorePayload(allowed);
  if (!sanitizedAllowed || Object.keys(sanitizedAllowed).length === 0) {
    return true;
  }

  sanitizedAllowed.updatedAt = serverTimestamp();

  const wasOptedIn =
    currentData.visibility === 'public' &&
    currentData.leaderboardOptIn === true &&
    currentData.countersReconciled === true;
  const nextOptIn =
    typeof sanitizedAllowed.leaderboardOptIn === 'boolean'
      ? sanitizedAllowed.leaderboardOptIn
      : currentData.leaderboardOptIn === true;
  const shouldHaveProjection =
    nextVisibility === 'public' &&
    nextOptIn === true &&
    currentData.countersReconciled === true;

  const mergedTreeData = {
    ...currentData,
    ...sanitizedAllowed,
    visibility: nextVisibility,
  };

  const batch = writeBatch(firestoreDb);
  batch.update(treeRef, sanitizedAllowed);

  if (
    (updates.visibility === 'private' || updates.visibility === 'public') &&
    currentData.shareId
  ) {
    const shareLinkRef = doc(firestoreDb, SHARE_LINKS_COLLECTION, currentData.shareId);
    const shareLinkSnap = await getDoc(shareLinkRef).catch(() => null);
    if (shareLinkSnap?.exists()) {
      batch.update(shareLinkRef, {
        visibility: updates.visibility,
        updatedAt: serverTimestamp(),
      });
    }
  }

  const pubRef = doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId);
  let remainingOrnOps = [];

  if (shouldHaveProjection) {
    if (!wasOptedIn) {
      const rawOrnsSnap = await getDocs(
        collection(firestoreDb, TREES_COLLECTION, treeId, 'ornaments')
      );
      const validOrns = [];
      rawOrnsSnap.forEach((d) => {
        const cleanOrn = sanitizePublicOrnamentDoc(d.id, d.data());
        if (cleanOrn) {
          validOrns.push({
            type: 'set',
            ref: doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId, 'ornaments', d.id),
            data: cleanOrn,
          });
        }
      });
      const firstChunk = validOrns.slice(0, 450);
      remainingOrnOps = validOrns.slice(450);
      batch.set(
        pubRef,
        buildPublicLeaderboardPayload(treeId, mergedTreeData, serverTimestamp(), {
          projectionReady: remainingOrnOps.length === 0,
        })
      );
      firstChunk.forEach((op) => batch.set(op.ref, op.data));
    } else {
      batch.set(
        pubRef,
        buildPublicLeaderboardPayload(treeId, mergedTreeData, serverTimestamp(), {
          projectionReady: true,
        })
      );
    }
  } else if (wasOptedIn) {
    batch.delete(pubRef);
  }

  await batch.commit();

  if (remainingOrnOps.length > 0) {
    await commitChunkedBatchOperations(
      firestoreDb,
      (db) => writeBatch(db),
      remainingOrnOps
    );
    // Final transactional readiness check: abort if owner opted out or switched to private mid-sync,
    // and refresh counters from live trees/{treeId} if concurrent mutations occurred.
    await runTransaction(firestoreDb, async (tx) => {
      const freshTreeSnap = await tx.get(treeRef);
      if (!freshTreeSnap.exists()) return;
      const freshData = freshTreeSnap.data() || {};
      if (
        freshData.deleting === true ||
        freshData.visibility !== 'public' ||
        freshData.leaderboardOptIn !== true ||
        freshData.countersReconciled !== true
      ) {
        return;
      }
      tx.set(
        pubRef,
        buildPublicLeaderboardPayload(treeId, freshData, serverTimestamp(), {
          projectionReady: true,
        })
      );
    });
  }

  if (!shouldHaveProjection && wasOptedIn) {
    const orphanedSnap = await getDocs(
      collection(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId, 'ornaments')
    ).catch(() => null);
    if (orphanedSnap && !orphanedSnap.empty) {
      const delOps = orphanedSnap.docs.map((d) => ({ type: 'delete', ref: d.ref }));
      await commitChunkedBatchOperations(
        firestoreDb,
        (db) => writeBatch(db),
        delOps
      ).catch(() => {});
    }
  }

  return true;
}

export async function deleteSharedTreeDocument(treeId, actorId) {
  assertDbReady();
  if (!treeId || !actorId) {
    throw new Error('Tree ID and owner UID are required.');
  }
  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const snap = await getDoc(treeRef);
  if (!snap.exists()) return true;
  const data = snap.data() || {};
  if (data.ownerId !== actorId) {
    throw new Error('Only the tree owner can delete this shared tree.');
  }

  // Mark tree as deleting first (one-way flag) so subcollections & chunked retries are permitted
  if (data.deleting !== true) {
    await updateDoc(treeRef, {
      deleting: true,
      updatedAt: serverTimestamp(),
    });
  }

  const [
    ornSnap,
    memSnap,
    wishSnap,
    contribSnap,
    typeCountSnap,
    invSnap,
    shareLinkSnap,
    previewSnap,
    pubSnap,
    pubOrnSnap,
  ] = await Promise.all([
    getDocs(collection(firestoreDb, TREES_COLLECTION, treeId, 'ornaments')),
    getDocs(collection(firestoreDb, TREES_COLLECTION, treeId, MEMBERS_SUBCOLLECTION)),
    getDocs(collection(firestoreDb, TREES_COLLECTION, treeId, 'wishes')),
    getDocs(collection(firestoreDb, TREES_COLLECTION, treeId, 'contributions')),
    getDocs(collection(firestoreDb, TREES_COLLECTION, treeId, 'typeCounts')),
    getDocs(query(collection(firestoreDb, 'invitations'), where('inviterId', '==', actorId))),
    data.shareId
      ? getDoc(doc(firestoreDb, SHARE_LINKS_COLLECTION, data.shareId)).catch(() => null)
      : Promise.resolve(null),
    getDoc(doc(firestoreDb, 'treePreviews', treeId)).catch(() => null),
    getDoc(doc(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId)).catch(() => null),
    getDocs(collection(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION, treeId, 'ornaments')).catch(() => null),
  ]);

  const deleteOps = [];
  ornSnap.forEach((d) => deleteOps.push({ type: 'delete', ref: d.ref }));
  memSnap.forEach((d) => deleteOps.push({ type: 'delete', ref: d.ref }));
  wishSnap.forEach((d) => deleteOps.push({ type: 'delete', ref: d.ref }));
  contribSnap.forEach((d) => deleteOps.push({ type: 'delete', ref: d.ref }));
  typeCountSnap.forEach((d) => deleteOps.push({ type: 'delete', ref: d.ref }));
  invSnap.forEach((d) => {
    if (d.data()?.treeId === treeId) {
      deleteOps.push({ type: 'delete', ref: d.ref });
    }
  });
  if (shareLinkSnap && shareLinkSnap.exists()) {
    deleteOps.push({ type: 'delete', ref: shareLinkSnap.ref });
  }
  if (previewSnap && previewSnap.exists()) {
    deleteOps.push({ type: 'delete', ref: previewSnap.ref });
  }
  if (pubOrnSnap && !pubOrnSnap.empty) {
    pubOrnSnap.forEach((d) => deleteOps.push({ type: 'delete', ref: d.ref }));
  }
  if (pubSnap && pubSnap.exists()) {
    deleteOps.push({ type: 'delete', ref: pubSnap.ref });
  }

  if (deleteOps.length > 0) {
    await commitChunkedBatchOperations(
      firestoreDb,
      (db) => writeBatch(db),
      deleteOps
    );
  }

  // Delete parent tree document only after all child and linked records succeed
  await deleteDoc(treeRef);
  return true;
}

/**
 * Removes a non-owner member from a shared tree via Firestore transaction
 * without deleting contribution history or restoring their contribution slot.
 */
export async function removeTreeMember(treeId, memberUid, actorUid = null) {
  assertDbReady();
  const callerUid = firebaseAuth?.currentUser?.uid || actorUid;
  if (!callerUid || !firebaseAuth?.currentUser?.emailVerified) {
    throw new Error('Please sign in with a verified account to remove members.');
  }
  if (!treeId || !memberUid) {
    throw new Error('Tree ID and member UID are required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const memberRef = doc(firestoreDb, TREES_COLLECTION, treeId, MEMBERS_SUBCOLLECTION, memberUid);

  await runTransaction(firestoreDb, async (tx) => {
    const treeSnap = await tx.get(treeRef);
    if (!treeSnap.exists()) {
      throw new Error('Shared tree not found.');
    }
    const data = treeSnap.data() || {};
    if (data.ownerId !== callerUid) {
      throw new Error('Only the tree owner can remove members.');
    }
    if (memberUid === data.ownerId) {
      throw new Error('The tree owner cannot be removed from their own tree.');
    }

    const currentMemberIds = Array.isArray(data.memberIds) ? data.memberIds : [];
    const nextMemberIds = currentMemberIds.filter((id) => id !== memberUid);
    const nextMembers = (Array.isArray(data.members) ? data.members : []).filter(
      (m) => (m.id || m.uid) !== memberUid
    );

    tx.update(treeRef, {
      memberIds: nextMemberIds,
      members: nextMembers,
      updatedAt: serverTimestamp(),
    });
    tx.delete(memberRef);
  });

  return true;
}

/**
 * Allows a non-owner member to leave a shared tree via Firestore transaction
 * without deleting the tree or restoring their contribution slot.
 */
export async function leaveSharedTree(treeId, memberUid = null) {
  assertDbReady();
  const callerUid = firebaseAuth?.currentUser?.uid || memberUid;
  if (!callerUid || !firebaseAuth?.currentUser?.emailVerified) {
    throw new Error('Please sign in with a verified account to leave this tree.');
  }
  if (!treeId) {
    throw new Error('Tree ID is required.');
  }

  const treeRef = doc(firestoreDb, TREES_COLLECTION, treeId);
  const memberRef = doc(firestoreDb, TREES_COLLECTION, treeId, MEMBERS_SUBCOLLECTION, callerUid);

  await runTransaction(firestoreDb, async (tx) => {
    const treeSnap = await tx.get(treeRef);
    if (!treeSnap.exists()) {
      throw new Error('Shared tree not found.');
    }
    const data = treeSnap.data() || {};
    if (data.ownerId === callerUid) {
      throw new Error('Owners cannot leave their own tree; delete it instead.');
    }

    const currentMemberIds = Array.isArray(data.memberIds) ? data.memberIds : [];
    if (!currentMemberIds.includes(callerUid)) {
      throw new Error('You are not a member of this shared tree.');
    }

    const nextMemberIds = currentMemberIds.filter((id) => id !== callerUid);
    const nextMembers = (Array.isArray(data.members) ? data.members : []).filter(
      (m) => (m.id || m.uid) !== callerUid
    );

    tx.update(treeRef, {
      memberIds: nextMemberIds,
      members: nextMembers,
      updatedAt: serverTimestamp(),
    });
    tx.delete(memberRef);
  });

  return true;
}


export {
  isEligiblePublicLeaderboardTree,
  rankLeaderboardTrees,
  serializePublicLeaderboardTree,
};

/**
 * Fetches eligible public leaderboard trees using bounded one-shot Firestore queries.
 */
export async function getPublicLeaderboardTrees({ limitCount = 12, startAfterDoc = null } = {}) {
  if (!isFirebaseConfigured || !firestoreDb) {
    return { trees: [], lastDoc: null, hasMore: false };
  }

  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(limitCount) || 12)));
  const constraints = [
    where('projectionReady', '==', true),
    orderBy('activeContributorCount', 'desc'),
    orderBy('ornamentCount', 'desc'),
    orderBy('updatedAt', 'desc'),
    ...(startAfterDoc ? [startAfter(startAfterDoc)] : []),
    limit(safeLimit),
  ];

  const snap = await getDocs(
    query(collection(firestoreDb, PUBLIC_LEADERBOARD_COLLECTION), ...constraints)
  );
  const trees = rankLeaderboardTrees(
    snap.docs
      .map((d) => serializePublicLeaderboardTree(d.id, d.data()))
      .filter(Boolean)
  );
  const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
  const hasMore = snap.docs.length === safeLimit;
  return { trees, lastDoc, hasMore };
}
