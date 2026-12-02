/**
 * Shared ornament & gift contribution rules for personal and shared trees.
 */

export const MAX_ORNAMENTS_PER_TYPE = 5;

export function getDecorationCatalogId(item) {
  if (!item) return '';
  return item.catalogId || item.ornamentId || item.shape || item.decorationType || '';
}

export function countDecorationType(items, catalogId) {
  if (!Array.isArray(items) || !catalogId) return 0;
  return items.reduce((count, item) => {
    return getDecorationCatalogId(item) === catalogId ? count + 1 : count;
  }, 0);
}

export function getRemainingTypeSlots(items, catalogId) {
  const used = countDecorationType(items, catalogId);
  return Math.max(0, MAX_ORNAMENTS_PER_TYPE - used);
}

export function validateSharedContribution({ tree, contributorId, catalogId }) {
  if (!tree) {
    return { allowed: false, reason: 'Shared tree not found.' };
  }
  if (!contributorId) {
    return { allowed: false, reason: 'Please sign in to contribute a decoration.' };
  }

  const usedIds = Array.isArray(tree.usedContributionUserIds)
    ? tree.usedContributionUserIds
    : [];
  const contributors = Array.isArray(tree.contributors) ? tree.contributors : [];

  if (usedIds.includes(contributorId) || contributors.includes(contributorId)) {
    return {
      allowed: false,
      reason: 'One participant can only contribute one ornament to this shared tree.',
    };
  }

  if (catalogId && countDecorationType(tree.decorations || [], catalogId) >= MAX_ORNAMENTS_PER_TYPE) {
    return {
      allowed: false,
      reason: `Maximum ${MAX_ORNAMENTS_PER_TYPE} of this ornament type reached on this tree.`,
    };
  }

  return { allowed: true, reason: '' };
}
