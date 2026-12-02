/**
 * Development-only Firestore foundation verification utility.
 * Never imported in production UI and never runs automatically on app startup.
 */
import { firebaseAuth, firestoreDb, isFirebaseConfigured } from './firebase';
import { createUserProfile, getUserProfile } from './userService';
import { createTreeDocument, deleteTreeDocument, getTreeById } from './treeService';

export async function runFirestoreFoundationVerification() {
  if (!import.meta.env.DEV) {
    throw new Error('Firestore verification utility is restricted to development mode.');
  }

  const results = [];
  const record = (step, passed, detail) => {
    results.push({ step, passed, detail });
  };

  // 1. Firestore initialization
  record(
    '1. Firestore initialization',
    Boolean(isFirebaseConfigured && firestoreDb),
    isFirebaseConfigured && firestoreDb
      ? 'Firestore initialized cleanly.'
      : 'Missing Firebase configuration.'
  );
  if (!isFirebaseConfigured || !firestoreDb) return { results, testTreeId: null };

  const currentUser = firebaseAuth?.currentUser;
  if (!currentUser) {
    record(
      'Auth precondition',
      false,
      'Sign in with a verified Firebase user first before running live Firestore checks.'
    );
    return { results, testTreeId: null };
  }

  const uid = currentUser.uid;
  let createdTreeId = null;

  // 2. Authenticated user creates own profile
  try {
    await createUserProfile(currentUser);
    record('2. Create own profile', true, `Profile ensured at users/${uid}`);
  } catch (err) {
    record('2. Create own profile', false, err.message);
  }

  // 3. Authenticated user reads own profile
  try {
    const profile = await getUserProfile(uid);
    record('3. Read own profile', Boolean(profile?.uid === uid), `Read users/${uid}`);
  } catch (err) {
    record('3. Read own profile', false, err.message);
  }

  // 4. Unauthorized read of another user's private profile rejected
  try {
    await getUserProfile('__unauthorized_test_user__');
    record(
      '4. Reject unauthorized profile read',
      false,
      'Unexpectedly allowed reading another user profile!'
    );
  } catch (err) {
    const rejected = /permission|insufficient/i.test(err?.code || err?.message || '');
    record(
      '4. Reject unauthorized profile read',
      rejected,
      rejected ? 'Rejected by Firestore security rules.' : err.message
    );
  }

  // 5. Create test tree under authorized user
  const testTreeId = `__dev_test_tree_${uid.slice(0, 8)}_${Date.now()}`;
  try {
    const created = await createTreeDocument(uid, {
      id: testTreeId,
      groupName: '__DEV_TEST_TREE__',
      visibility: 'private',
      isShared: true,
      ownerName: currentUser.displayName || 'Dev Tester',
    });
    createdTreeId = created.id;
    record('5. Create test tree', true, `Created trees/${createdTreeId}`);
  } catch (err) {
    record('5. Create test tree', false, err.message);
  }

  // 6. Retrieve own test tree
  if (createdTreeId) {
    try {
      const fetched = await getTreeById(createdTreeId);
      record(
        '6. Retrieve test tree',
        Boolean(fetched?.id === createdTreeId),
        `Retrieved trees/${createdTreeId}`
      );
    } catch (err) {
      record('6. Retrieve test tree', false, err.message);
    }
  }

  // 7. Unauthorized tree access rejected
  try {
    await getTreeById('__unauthorized_private_tree__');
    record(
      '7. Reject unauthorized tree read',
      false,
      'Unexpectedly allowed reading unauthorized tree!'
    );
  } catch (err) {
    const rejected = /permission|insufficient/i.test(err?.code || err?.message || '');
    record(
      '7. Reject unauthorized tree read',
      rejected,
      rejected ? 'Rejected by Firestore security rules.' : err.message
    );
  }

  return { results, testTreeId: createdTreeId };
}

export async function cleanupFirestoreVerificationDocs(testTreeId) {
  if (!import.meta.env.DEV || !testTreeId) return false;
  await deleteTreeDocument(testTreeId);
  return true;
}
