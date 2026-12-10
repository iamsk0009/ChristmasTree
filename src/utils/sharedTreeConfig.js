import { CANONICAL_DEFAULT_TREE_CONFIGURATION } from './firestoreSanitizer.js';

export function canUpdateSharedTreeConfiguration(sharedTree, userId) {
  return Boolean(sharedTree && userId && sharedTree.ownerId === userId);
}

export function resolveSharedTreeOwnerContext(sharedTree, userId) {
  const isSharedMode = Boolean(sharedTree);
  return {
    isSharedMode,
    // Personal Tree settings remain editable through their existing Redux path.
    isOwner: !isSharedMode || canUpdateSharedTreeConfiguration(sharedTree, userId),
    treeConfiguration: isSharedMode
      ? {
          ...CANONICAL_DEFAULT_TREE_CONFIGURATION,
          ...(sharedTree.treeConfiguration || {}),
        }
      : null,
  };
}

export function mergeSharedTreeConfiguration(sharedTree, updates = {}, pending = {}) {
  return {
    ...CANONICAL_DEFAULT_TREE_CONFIGURATION,
    ...(sharedTree?.treeConfiguration || {}),
    ...(pending || {}),
    ...(updates || {}),
  };
}
