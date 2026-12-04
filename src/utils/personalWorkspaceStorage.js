const PERSONAL_WORKSPACE_PREFIX = 'christmastree_personal_ws_v1:';
const ACTIVE_PERSONAL_TREE_KEY = 'christmastree_active_personal_id_v1';
const LEGACY_KEYS = {
  tree: 'christmastree_tree_v1',
  ornaments: 'christmastree_ornaments_v1',
  topper: 'christmastree_topper_v1',
  environment: 'christmastree_env_v1',
};

function getStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof localStorage !== 'undefined') return localStorage;
  return null;
}

function safeParse(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function getPersonalWorkspaceStorageKey(treeId) {
  const normalized = typeof treeId === 'string' && treeId.trim() ? treeId.trim() : 'local';
  return `${PERSONAL_WORKSPACE_PREFIX}${normalized}`;
}

export function savePersonalWorkspaceSnapshot(treeId, snapshot, storageOverride = null) {
  const storage = getStorage(storageOverride);
  if (!storage || !snapshot || typeof snapshot !== 'object') return false;
  try {
    const key = getPersonalWorkspaceStorageKey(treeId);
    storage.setItem(
      key,
      JSON.stringify({
        treeId: treeId || 'local',
        tree: snapshot.tree || {},
        ornaments: snapshot.ornaments || { items: [], lights: {} },
        topper: snapshot.topper || {},
        environment: snapshot.environment || { preset: 'classic-red', snowfallEnabled: false },
        updatedAt: Date.now(),
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function loadPersonalWorkspaceSnapshot(treeId, storageOverride = null) {
  const storage = getStorage(storageOverride);
  if (!storage) return null;
  try {
    const key = getPersonalWorkspaceStorageKey(treeId);
    const existing = safeParse(storage.getItem(key));
    if (existing) return existing;
    return migrateLegacyGlobalPersonalStorage(treeId, storage);
  } catch {
    return null;
  }
}

export function deletePersonalWorkspaceSnapshot(treeId, storageOverride = null) {
  const storage = getStorage(storageOverride);
  if (!storage || !treeId) return false;
  try {
    storage.removeItem(getPersonalWorkspaceStorageKey(treeId));
    return true;
  } catch {
    return false;
  }
}

/**
 * Migrates legacy global personal localStorage keys into the per-tree namespace
 * ONLY when no per-tree snapshot exists yet AND the owning tree ID is known
 * (either `treeId === 'local'` with no active cloud ID, or `christmastree_active_personal_id_v1 === treeId`).
 */
export function migrateLegacyGlobalPersonalStorage(treeId, storageOverride = null) {
  const storage = getStorage(storageOverride);
  if (!storage || !treeId) return null;
  try {
    const targetKey = getPersonalWorkspaceStorageKey(treeId);
    if (storage.getItem(targetKey)) {
      return safeParse(storage.getItem(targetKey));
    }

    const activeLegacyOwner = storage.getItem(ACTIVE_PERSONAL_TREE_KEY) || null;
    const isOwningTree =
      (treeId === 'local' && !activeLegacyOwner) || activeLegacyOwner === treeId;
    if (!isOwningTree) {
      return null;
    }

    const tree = safeParse(storage.getItem(LEGACY_KEYS.tree));
    const ornaments = safeParse(storage.getItem(LEGACY_KEYS.ornaments));
    const topper = safeParse(storage.getItem(LEGACY_KEYS.topper));
    const environment = safeParse(storage.getItem(LEGACY_KEYS.environment));

    if (!tree && !ornaments && !topper && !environment) {
      return null;
    }

    const migrated = {
      treeId,
      tree: tree || {},
      ornaments: ornaments || { items: [], lights: {} },
      topper: topper || {},
      environment: environment || { preset: 'classic-red', snowfallEnabled: false },
      updatedAt: Date.now(),
    };
    storage.setItem(targetKey, JSON.stringify(migrated));
    // Verify write succeeded before clearing legacy global keys
    if (storage.getItem(targetKey)) {
      storage.removeItem(LEGACY_KEYS.tree);
      storage.removeItem(LEGACY_KEYS.ornaments);
      storage.removeItem(LEGACY_KEYS.topper);
      storage.removeItem(LEGACY_KEYS.environment);
    }
    return migrated;
  } catch {
    return null;
  }
}
