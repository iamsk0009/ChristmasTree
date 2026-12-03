/**
 * Shared ornament, gift, lights, and topper contribution rules for shared trees.
 *
 * Rule A: Every participant (owner or friend) gets 1 permanent contribution total.
 *         Deleting a contribution never restores the slot.
 * Rule B: Tree-wide catalog limits:
 *         - Each individual ornament catalog item: max 5
 *         - Each individual gift catalog item: max 5
 *         - Lights: max 1 complete lighting setup
 *         - Topper: max 1 complete topper
 */

export const MAX_ORNAMENTS_PER_TYPE = 5;
export const MAX_GIFTS_PER_TYPE = 5;
export const MAX_LIGHTS_PER_TREE = 1;
export const MAX_TOPPER_PER_TREE = 1;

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
    return { hasUsedSlot: false, contribution: null, activeDecoration: null };
  }

  const usedIds = Array.isArray(tree.usedContributionUserIds)
    ? tree.usedContributionUserIds
    : [];
  const contributors = Array.isArray(tree.contributors) ? tree.contributors : [];
  const contributions = Array.isArray(tree.contributions) ? tree.contributions : [];
  const decorations = Array.isArray(tree.decorations) ? tree.decorations : [];

  const contribution =
    contributions.find(
      (c) => c.participantId === contributorId || c.contributionId === contributorId
    ) || null;
  const activeDecoration =
    decorations.find(
      (d) => d.contributorId === contributorId && d.status !== 'deleted'
    ) || null;

  const hasUsedSlot =
    usedIds.includes(contributorId) ||
    contributors.includes(contributorId) ||
    Boolean(contribution);

  return {
    hasUsedSlot,
    contribution,
    activeDecoration,
  };
}

export function validateSharedContribution({ tree, contributorId, catalogId }) {
  if (!tree) {
    return { allowed: false, reason: 'Shared tree not found.' };
  }
  if (!contributorId) {
    return { allowed: false, reason: 'Please sign in to contribute a decoration.' };
  }

  const { hasUsedSlot } = getParticipantContribution(tree, contributorId);
  if (hasUsedSlot) {
    return {
      allowed: false,
      reason:
        'You have already used your one contribution slot on this shared tree. Deleting a decoration does not restore it.',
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

  if (
    catalogId &&
    countDecorationType(tree.decorations || [], catalogId) >= MAX_ORNAMENTS_PER_TYPE
  ) {
    return {
      allowed: false,
      reason: `Maximum ${MAX_ORNAMENTS_PER_TYPE} of this item reached on this shared tree.`,
    };
  }

  return { allowed: true, reason: '' };
}
