/**
 * Shared ornament, gift, lights, and topper contribution rules for shared trees.
 *
 * Rule A: Participants have full editing freedom (add, edit, delete, replace)
 *         using the exact same owner catalog quantity limits until they
 *         explicitly press "Finish Decoration" (status === 'completed').
 * Rule B: Tree-wide catalog limits (identical to owner rules):
 *         - Each individual ornament catalog item: max 5
 *         - Each individual gift catalog item: max 5
 *         - Lights: max 1 complete lighting setup
 *         - Topper: max 1 complete topper
 */

export const MAX_ORNAMENTS_PER_TYPE = 5;
export const MAX_GIFTS_PER_TYPE = 5;
export const MAX_LIGHTS_PER_TREE = 1;
export const MAX_TOPPER_PER_TREE = 1;
export const ONE_TYPE_AT_A_TIME_MESSAGE =
  'Remove all your current decorations before choosing another type.';

export const SINGLETON_CATALOG_IDS = new Set(['lights', 'topper']);

export function getCatalogItemLimit(catalogId) {
  if (catalogId === 'lights') return MAX_LIGHTS_PER_TREE;
  if (catalogId === 'topper') return MAX_TOPPER_PER_TREE;
  return MAX_ORNAMENTS_PER_TYPE;
}

export function getDecorationCatalogId(item) {
  if (!item) return '';
  return (
    item.catalogId ||
    item.ornamentId ||
    item.type ||
    item.shape ||
    item.decorationType ||
    ''
  );
}

export function countDecorationType(items, catalogId) {
  if (!Array.isArray(items) || !catalogId) return 0;
  return items.reduce((count, item) => {
    if (item?.status === 'deleted') return count;
    return getDecorationCatalogId(item) === catalogId ? count + 1 : count;
  }, 0);
}

export function countParticipantDecorationType({
  items = [],
  catalogId,
  isShared = false,
  contributorId = null,
}) {
  if (!Array.isArray(items) || !catalogId) return 0;
  if (!isShared) {
    return countDecorationType(items, catalogId);
  }
  if (!contributorId) return 0;
  return items.reduce((count, item) => {
    if (!item || item.status === 'deleted') return count;
    if (item.contributorId !== contributorId) return count;
    return getDecorationCatalogId(item) === catalogId ? count + 1 : count;
  }, 0);
}

export function isSingletonActiveOnTree(tree, catalogId) {
  if (!tree) return false;
  const activeContribs = Array.isArray(tree.contributions)
    ? tree.contributions.filter((c) => c?.status === 'active')
    : [];

  if (catalogId === 'lights') {
    if (activeContribs.some((c) => c.catalogId === 'lights')) return true;
    if (countDecorationType(tree.decorations || [], 'lights') > 0) return true;
    if (tree.lighting?.enabled === true) return true;
    return Boolean(tree.lighting?.contributorId && tree.lighting?.enabled !== false);
  }

  if (catalogId === 'topper') {
    if (activeContribs.some((c) => c.catalogId === 'topper')) return true;
    if (countDecorationType(tree.decorations || [], 'topper') > 0) return true;
    if (tree.topper?.type && tree.topper.type !== 'none') return true;
    return Boolean(
      tree.topper?.contributorId &&
        tree.topper?.type &&
        tree.topper.type !== 'none'
    );
  }

  return false;
}

export function getRemainingTypeSlots(items, catalogId, tree = null) {
  const limit = getCatalogItemLimit(catalogId);
  if (SINGLETON_CATALOG_IDS.has(catalogId)) {
    const used = isSingletonActiveOnTree(tree, catalogId) ? 1 : 0;
    return Math.max(0, limit - used);
  }
  const used = countDecorationType(items, catalogId);
  return Math.max(0, limit - used);
}

export function getParticipantContribution(tree, contributorId) {
  if (!tree || !contributorId) {
    return {
      isCompleted: false,
      hasUsedSlot: false,
      status: 'editing',
      contribution: null,
      activeDecoration: null,
      activeDecorations: [],
      activeCatalogId: null,
    };
  }

  const contributions = Array.isArray(tree.contributions) ? tree.contributions : [];
  const decorations = Array.isArray(tree.decorations) ? tree.decorations : [];

  const contribution =
    contributions.find(
      (c) => c.participantId === contributorId || c.contributionId === contributorId
    ) || null;
  const activeDecorations = decorations.filter(
    (d) => d.contributorId === contributorId && d.status !== 'deleted'
  );
  const activeDecoration = activeDecorations[0] || null;
  const isCompleted = contribution?.status === 'completed';

  let activeCatalogId = null;
  if (activeDecorations.length > 0) {
    activeCatalogId = getDecorationCatalogId(activeDecorations[0]) || null;
  } else if (
    tree.lighting?.contributorId === contributorId &&
    tree.lighting?.enabled !== false
  ) {
    activeCatalogId = 'lights';
  } else if (
    tree.topper?.contributorId === contributorId &&
    tree.topper?.type &&
    tree.topper.type !== 'none'
  ) {
    activeCatalogId = 'topper';
  }

  return {
    isCompleted,
    hasUsedSlot: isCompleted,
    status: isCompleted ? 'completed' : contribution?.status || 'editing',
    contribution,
    activeDecoration,
    activeDecorations,
    activeCatalogId,
  };
}

export function canParticipantSelectCatalogType({
  tree,
  contributorId,
  catalogId,
}) {
  if (!tree || !contributorId || !catalogId) {
    return { allowed: true, reason: '', activeCatalogId: null };
  }

  const { isCompleted, activeCatalogId } = getParticipantContribution(
    tree,
    contributorId
  );
  if (isCompleted) {
    return {
      allowed: false,
      reason: 'Your decoration is complete! Your contributions are now locked.',
      activeCatalogId,
    };
  }

  if (activeCatalogId && activeCatalogId !== catalogId) {
    return {
      allowed: false,
      reason: ONE_TYPE_AT_A_TIME_MESSAGE,
      activeCatalogId,
    };
  }

  return { allowed: true, reason: '', activeCatalogId };
}

export function validateSharedContribution({ tree, contributorId, catalogId }) {
  if (!tree) {
    return { allowed: false, reason: 'Shared tree not found.' };
  }
  if (!contributorId) {
    return { allowed: false, reason: 'Please sign in to contribute a decoration.' };
  }

  const { isCompleted, activeCatalogId } = getParticipantContribution(tree, contributorId);
  if (isCompleted) {
    return {
      allowed: false,
      reason:
        'Your decoration is complete! Your contributions are now locked.',
    };
  }

  if (activeCatalogId && catalogId && activeCatalogId !== catalogId) {
    return {
      allowed: false,
      reason: ONE_TYPE_AT_A_TIME_MESSAGE,
    };
  }

  if (catalogId === 'lights') {
    if (isSingletonActiveOnTree(tree, 'lights')) {
      return {
        allowed: false,
        reason: 'Lights have already been added to this shared tree (limit: 1 per tree).',
      };
    }
    return { allowed: true, reason: '' };
  }

  if (catalogId === 'topper') {
    if (isSingletonActiveOnTree(tree, 'topper')) {
      return {
        allowed: false,
        reason: 'A topper has already been added to this shared tree (limit: 1 per tree).',
      };
    }
    return { allowed: true, reason: '' };
  }

  const maxLimit = getCatalogItemLimit(catalogId);
  if (
    catalogId &&
    countDecorationType(tree.decorations || [], catalogId) >= maxLimit
  ) {
    return {
      allowed: false,
      reason: `Maximum ${maxLimit} of this item reached on this shared tree.`,
    };
  }

  return { allowed: true, reason: '' };
}

export function getPersonalActiveCatalogId({
  items = [],
  lights = null,
  topper = null,
} = {}) {
  const activeItems = Array.isArray(items)
    ? items.filter((item) => item?.status !== 'deleted')
    : [];
  if (activeItems.length > 0) {
    return getDecorationCatalogId(activeItems[0]) || null;
  }
  if (lights?.enabled === true) {
    return 'lights';
  }
  if (topper?.type && topper.type !== 'none') {
    return 'topper';
  }
  return null;
}

export function canPersonalSelectCatalogType({
  items = [],
  lights = null,
  topper = null,
  catalogId,
} = {}) {
  const activeCatalogId = getPersonalActiveCatalogId({ items, lights, topper });
  if (!catalogId) {
    return { allowed: true, reason: '', activeCatalogId };
  }
  if (activeCatalogId && activeCatalogId !== catalogId) {
    return {
      allowed: false,
      reason: ONE_TYPE_AT_A_TIME_MESSAGE,
      activeCatalogId,
    };
  }
  return { allowed: true, reason: '', activeCatalogId };
}

export function validatePersonalContribution({
  items = [],
  lights = null,
  topper = null,
  catalogId,
} = {}) {
  const typeCheck = canPersonalSelectCatalogType({
    items,
    lights,
    topper,
    catalogId,
  });
  if (!typeCheck.allowed) {
    return { allowed: false, reason: typeCheck.reason };
  }

  const maxLimit = getCatalogItemLimit(catalogId);
  if (
    catalogId &&
    !SINGLETON_CATALOG_IDS.has(catalogId) &&
    countDecorationType(items, catalogId) >= maxLimit
  ) {
    return {
      allowed: false,
      reason: `Maximum ${maxLimit} of this item allowed per tree.`,
    };
  }

  return { allowed: true, reason: '' };
}
