import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { firestoreDb, isFirebaseConfigured } from './firebase';

export const USERS_COLLECTION = 'users';

function assertDbReady() {
  if (!isFirebaseConfigured || !firestoreDb) {
    throw new Error('Cloud Firestore is not configured in this environment.');
  }
}

function assertUid(uid) {
  if (!uid || typeof uid !== 'string') {
    throw new Error('Authenticated user UID is required.');
  }
}

/**
 * Creates a user profile document at users/{uid} if it does not already exist.
 * Never overwrites an existing profile during login, and never stores passwords or tokens.
 */
export async function createUserProfile(user) {
  assertDbReady();
  assertUid(user?.uid || user?.id);

  const uid = user.uid || user.id;
  const ref = doc(firestoreDb, USERS_COLLECTION, uid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    return { id: existing.id, ...existing.data(), created: false };
  }

  const displayName =
    String(user.displayName || user.name || '').trim() ||
    String(user.email || '').split('@')[0] ||
    'Decorator';

  const profileData = {
    uid,
    displayName: displayName.slice(0, 50),
    email: String(user.email || '').trim().toLowerCase(),
    photoURL: user.photoURL || null,
    providerId: user.providerId || 'password',
    bio: 'Holiday tree decorator & shared-group creator.',
    avatarColor: '#D6AD43',
    preferences: {
      emailNotifications: true,
      wishUnlockAlerts: true,
      inviteAlerts: true,
      defaultTreeVisibility: 'private',
      showProfileInExplore: true,
      reducedEffects: false,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(ref, profileData);
  return { id: uid, ...profileData, created: true };
}

export async function getUserProfile(uid) {
  assertDbReady();
  assertUid(uid);

  const ref = doc(firestoreDb, USERS_COLLECTION, uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * Updates allowed mutable profile fields on users/{uid}.
 */
export async function updateUserProfile(uid, updates) {
  assertDbReady();
  assertUid(uid);

  const allowed = {};
  if (typeof updates?.displayName === 'string' && updates.displayName.trim()) {
    allowed.displayName = updates.displayName.trim().slice(0, 50);
  }
  if (typeof updates?.bio === 'string') {
    allowed.bio = updates.bio.trim().slice(0, 180);
  }
  if (typeof updates?.avatarColor === 'string' && updates.avatarColor) {
    allowed.avatarColor = updates.avatarColor;
  }
  if (updates?.preferences && typeof updates.preferences === 'object') {
    allowed.preferences = updates.preferences;
  }

  if (Object.keys(allowed).length === 0) {
    throw new Error('No valid profile fields provided for update.');
  }

  allowed.updatedAt = serverTimestamp();
  const ref = doc(firestoreDb, USERS_COLLECTION, uid);
  await updateDoc(ref, allowed);
  return { id: uid, ...allowed };
}
