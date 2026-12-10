import {
  DECORATION_ITEMS,
  LIGHT_STYLES,
  TOPPER_OPTIONS,
} from '../data/decorationCatalog.js';

/**
 * Builds the normalized list of "My Decorations" for Personal Tree mode.
 * Returns an empty array in Shared Tree mode (My Decorations is Personal Tree only).
 */
export function buildMyDecorationsList({
  isShared = false,
  personalItems = [],
  personalLights = null,
  personalTopper = null,
} = {}) {
  if (isShared) return [];

  const entries = (personalItems || []).map((item) => {
    const id = item.id || item.decorationId;
    const catalogItem =
      DECORATION_ITEMS.find((c) => c.id === (item.catalogId || item.type)) ||
      DECORATION_ITEMS.find((c) => c.shape === item.shape) ||
      null;
    const isGift =
      (item.shape || item.decorationType) === 'gift' ||
      item.category === 'gifts' ||
      catalogItem?.category === 'gifts';

    return {
      id,
      catalogId: item.catalogId || catalogItem?.id || item.shape || 'classic-bauble',
      name: item.name || catalogItem?.name || (isGift ? 'Gift Box' : 'Ornament'),
      category: isGift ? 'Gifts' : 'Ornaments',
      kind: isGift ? 'gift' : 'ornament',
      color: item.color || catalogItem?.defaultColor || '#D92626',
      catalogItem: catalogItem || {
        id: item.catalogId || item.shape || 'classic-bauble',
        name: item.name || 'Ornament',
        shape: item.shape || 'bauble',
        defaultColor: item.color || '#D92626',
      },
      contributorId: null,
      contributorLabel: null,
      canDelete: true,
      isSelectableOnTree: Boolean(id),
    };
  });

  if (personalLights?.enabled) {
    const styleMeta = LIGHT_STYLES.find((s) => s.id === personalLights.style);
    entries.push({
      id: 'personal-lights',
      catalogId: 'lights',
      name: personalLights.useCustomColor
        ? 'Custom Fairy Lights'
        : styleMeta?.name
          ? `${styleMeta.name} Lights`
          : 'Fairy Lights',
      category: 'Lights',
      kind: 'lights',
      color: personalLights.useCustomColor
        ? personalLights.customColor || '#FFF0B8'
        : styleMeta?.colors?.[0] || '#FFF0B8',
      catalogItem: null,
      contributorId: null,
      contributorLabel: null,
      canDelete: true,
      isSelectableOnTree: false,
    });
  }

  if (personalTopper?.type && personalTopper.type !== 'none') {
    const topperMeta = TOPPER_OPTIONS.find((t) => t.id === personalTopper.type);
    entries.push({
      id: 'personal-topper',
      catalogId: 'topper',
      name: topperMeta?.name || 'Tree Topper',
      category: 'Topper',
      kind: 'topper',
      color: personalTopper.color || topperMeta?.defaultColor || '#FACC15',
      catalogItem: null,
      contributorId: null,
      contributorLabel: null,
      canDelete: true,
      isSelectableOnTree: false,
    });
  }

  return entries;
}
