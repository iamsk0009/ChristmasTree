import { sanitizeTreeConfiguration } from './firestoreSanitizer.js';

/**
 * Helpers for persisting active shared-tree configuration metadata to Firestore
 * when Save Changes is clicked in CreatorPage.
 */

export function canOwnerSyncSharedTreeToCloud({
  sharedTree,
  canUseCloud,
  actorId,
}) {
  if (!sharedTree || !canUseCloud || !actorId) return false;
  return sharedTree.ownerId === actorId;
}

export function getSharedTreeCloudDocId(sharedTree) {
  if (!sharedTree) return null;
  return sharedTree.id || sharedTree.sharedTreeId || null;
}

export function buildSharedTreeSaveMetadataPayload(sharedTree) {
  if (!sharedTree || typeof sharedTree !== 'object') return null;

  const payload = {};
  if (
    sharedTree.treeConfiguration &&
    typeof sharedTree.treeConfiguration === 'object'
  ) {
    const cleanedConfig = sanitizeTreeConfiguration(sharedTree.treeConfiguration, {
      includeDefaults: false,
    });
    if (Object.keys(cleanedConfig).length > 0) {
      payload.treeConfiguration = cleanedConfig;
    }
  }
  if (typeof sharedTree.themeId === 'string' && sharedTree.themeId) {
    payload.themeId = sharedTree.themeId;
  }
  if (typeof sharedTree.themeLabel === 'string' && sharedTree.themeLabel) {
    payload.themeLabel = sharedTree.themeLabel;
  }
  return payload;
}
