import {
  Bytes,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from './firebase';
import { buildPublicLeaderboardPayload } from '../../utils/leaderboardHelpers';

export const TREE_PREVIEWS_COLLECTION = 'treePreviews';
export const MAX_CLOUD_PREVIEW_BYTES = 153600; // 150 KB
export const CLOUD_PREVIEW_WIDTH = 360;
export const CLOUD_PREVIEW_HEIGHT = 420;
export const CLOUD_PREVIEW_SCHEMA_VERSION = 4;

/**
 * Atomically writes treePreviews/{treeId} (raw WebP Bytes) and updates
 * trees/{treeId}.previewVersion in a single Firestore writeBatch.
 */
export async function saveCloudTreePreview({
  treeId,
  ownerId,
  isShared = false,
  blob,
  width = CLOUD_PREVIEW_WIDTH,
  height = CLOUD_PREVIEW_HEIGHT,
  previewVersion = 1,
}) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId || !blob) return null;
  const actualContentType = String(blob.type || '').toLowerCase();
  // Firestore rules strictly require contentType == 'image/webp'; skip cloud upload cleanly
  // on iOS WebKit browsers where canvas.toBlob falls back to image/png (local L1 cache still works).
  if (actualContentType !== 'image/webp') {
    return null;
  }
  const user = firebaseAuth?.currentUser;
  if (!user || !user.uid || !user.emailVerified || user.uid !== ownerId) {
    return null;
  }

  const arrayBuffer = await blob.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);
  if (uint8.byteLength === 0 || uint8.byteLength > MAX_CLOUD_PREVIEW_BYTES) {
    throw new Error(
      `Preview image size (${uint8.byteLength} bytes) exceeds 150 KB Firestore limit.`
    );
  }

  const resolvedVersion = Math.max(1, Math.floor(Number(previewVersion) || 1));
  const batch = writeBatch(firestoreDb);
  const treeRef = doc(firestoreDb, 'trees', treeId);
  const previewRef = doc(firestoreDb, TREE_PREVIEWS_COLLECTION, treeId);

  batch.update(treeRef, {
    previewVersion: resolvedVersion,
    previewUpdatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (isShared) {
    const treeSnap = await getDoc(treeRef).catch(() => null);
    const treeData = treeSnap?.exists() ? treeSnap.data() : null;
    if (
      treeData &&
      treeData.visibility === 'public' &&
      treeData.leaderboardOptIn === true &&
      treeData.countersReconciled === true
    ) {
      batch.set(
        doc(firestoreDb, 'publicLeaderboard', treeId),
        buildPublicLeaderboardPayload(
          treeId,
          { ...treeData, previewVersion: resolvedVersion },
          serverTimestamp()
        )
      );
    }
  }

  batch.set(previewRef, {
    treeId,
    ownerId,
    isShared: Boolean(isShared),
    imageBytes: Bytes.fromUint8Array(uint8),
    contentType: 'image/webp',
    width: Math.round(width),
    height: Math.round(height),
    previewVersion: resolvedVersion,
    captureSchemaVersion: CLOUD_PREVIEW_SCHEMA_VERSION,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();

  return {
    treeId,
    ownerId,
    isShared: Boolean(isShared),
    bytes: uint8.byteLength,
    width: Math.round(width),
    height: Math.round(height),
    previewVersion: resolvedVersion,
  };
}

/**
 * Fetches treePreviews/{treeId} and converts Firestore Bytes back to a WebP Blob.
 * Returns { denied: true } when Firestore rules deny read access so callers
 * can invalidate any stale local IndexedDB cache.
 */
export async function getCloudTreePreview(treeId) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) return null;
  try {
    const snap = await getDoc(doc(firestoreDb, TREE_PREVIEWS_COLLECTION, treeId));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    const rawBytes = data.imageBytes;
    const uint8 =
      typeof rawBytes?.toUint8Array === 'function'
        ? rawBytes.toUint8Array()
        : rawBytes instanceof Uint8Array
          ? rawBytes
          : null;
    if (!uint8 || uint8.byteLength === 0) return null;

    const blob = new Blob([uint8], {
      type: data.contentType || 'image/webp',
    });

    return {
      treeId,
      ownerId: data.ownerId || null,
      isShared: Boolean(data.isShared),
      blob,
      mimeType: data.contentType || 'image/webp',
      width: data.width || CLOUD_PREVIEW_WIDTH,
      height: data.height || CLOUD_PREVIEW_HEIGHT,
      bytes: uint8.byteLength,
      previewVersion: Number(data.previewVersion || 1),
      captureSchemaVersion: Number(
        data.captureSchemaVersion || CLOUD_PREVIEW_SCHEMA_VERSION
      ),
    };
  } catch (err) {
    if (err?.code === 'permission-denied') {
      return { denied: true };
    }
    return null;
  }
}

export async function deleteCloudTreePreview(treeId) {
  if (!isFirebaseConfigured || !firestoreDb || !treeId) return;
  await deleteDoc(doc(firestoreDb, TREE_PREVIEWS_COLLECTION, treeId));
}
