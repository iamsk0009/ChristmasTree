import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebase';

export const TREES_COLLECTION = 'trees';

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
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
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
    themeId: treeInput?.themeId || treeInput?.environment?.preset || 'classic-red',
    themeLabel: treeInput?.themeLabel || 'Classic Red & Gold',
    environment: treeInput?.environment || {
      preset: treeInput?.themeId || 'classic-red',
      snowfallEnabled: false,
    },
    treeConfiguration: treeInput?.treeConfiguration || {
      type: 'classic',
      styleId: 'classic-tree',
      color: '#176B38',
      colorModified: false,
      trunkColor: '#4e3524',
      trunkColorModified: false,
      scale: 1,
      widthScale: 1,
      frostAmount: 0,
      branchDensity: 1,
      showTrunk: true,
      rotationY: 0,
    },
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
    previewImageUrl: treeInput?.previewImageUrl || null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(docRef, payload);
  return {
    ...payload,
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

export async function getUserTrees(uid) {
  assertDbReady();
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION);
  const ownedQuery = query(colRef, where('ownerId', '==', uid));
  const memberQuery = query(colRef, where('memberIds', 'array-contains', uid));

  const [ownedSnap, memberSnap] = await Promise.all([
    getDocs(ownedQuery),
    getDocs(memberQuery),
  ]);

  const byId = new Map();
  ownedSnap.forEach((d) => byId.set(d.id, serializeTreeDoc(d.id, d.data())));
  memberSnap.forEach((d) => byId.set(d.id, serializeTreeDoc(d.id, d.data())));
  return Array.from(byId.values());
}

export async function getUserPersonalTrees(uid) {
  assertDbReady();
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }

  const colRef = collection(firestoreDb, TREES_COLLECTION);
  const q = query(
    colRef,
    where('ownerId', '==', uid),
    where('isShared', '==', false)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => serializeTreeDoc(d.id, d.data()))
    .sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
}

export function subscribeToUserPersonalTrees(uid, onData, onError) {
  if (!isFirebaseConfigured || !firestoreDb || !uid) {
    onData?.([]);
    return () => {};
  }
  const colRef = collection(firestoreDb, TREES_COLLECTION);
  const q = query(
    colRef,
    where('ownerId', '==', uid),
    where('isShared', '==', false)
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
  }
  if (typeof updates?.themeId === 'string') allowed.themeId = updates.themeId;
  if (typeof updates?.themeLabel === 'string') allowed.themeLabel = updates.themeLabel;
  if (updates?.environment && typeof updates.environment === 'object') {
    allowed.environment = updates.environment;
  }
  if (updates?.treeConfiguration && typeof updates.treeConfiguration === 'object') {
    allowed.treeConfiguration = updates.treeConfiguration;
  }
  if (updates?.topper && typeof updates.topper === 'object') {
    allowed.topper = updates.topper;
  }
  if (updates?.lighting && typeof updates.lighting === 'object') {
    allowed.lighting = updates.lighting;
  }
  if (typeof updates?.previewImageUrl === 'string' || updates?.previewImageUrl === null) {
    allowed.previewImageUrl = updates.previewImageUrl;
  }

  if (Object.keys(allowed).length === 0) {
    throw new Error('No valid tree fields provided for update.');
  }

  allowed.updatedAt = serverTimestamp();
  const ref = doc(firestoreDb, TREES_COLLECTION, treeId);
  await updateDoc(ref, allowed);
  return {
    id: treeId,
    ...allowed,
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
  const ornSnap = await getDocs(ornCol);
  const batch = writeBatch(firestoreDb);
  ornSnap.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(firestoreDb, TREES_COLLECTION, treeId));
  await batch.commit();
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
