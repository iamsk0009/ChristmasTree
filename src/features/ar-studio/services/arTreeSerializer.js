import { DECORATION_ITEMS, LIGHT_STYLES } from '../../../data/decorationCatalog.js';
import { placeWishOrnamentOnTree } from '../../../utils/wishOrnamentPlacement.js';
import { AR_DEFAULT_HEIGHT_METERS, AR_ERROR_CODES } from '../constants/arConstants.js';
import { createARError } from '../utils/arErrors.js';
import { clampARHeightMeters } from '../utils/arScale.js';

function normalizeDecorationItem(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const catalogMatch = DECORATION_ITEMS.find(
    (c) =>
      c.id === (raw.ornamentId || raw.catalogId) ||
      c.shape === (raw.shape || raw.decorationType)
  );
  const shape = raw.shape || raw.decorationType || catalogMatch?.shape || 'bauble';
  const pos =
    Array.isArray(raw.position) && raw.position.length === 3
      ? raw.position.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0))
      : [0, shape === 'gift' ? 0 : 1.5, 0];
  const rot =
    Array.isArray(raw.rotation) && raw.rotation.length === 3
      ? raw.rotation.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0))
      : [0, 0, 0];

  return {
    id: raw.id || raw.decorationId || `ar-dec-${index}`,
    wishId: raw.wishId || null,
    isWishKeepsake: Boolean(raw.isWishKeepsake || raw.wishId),
    shape,
    category: raw.category || catalogMatch?.category || (shape === 'gift' ? 'gifts' : 'balls'),
    color: raw.color || catalogMatch?.defaultColor || '#D92626',
    metalness:
      typeof raw.metalness === 'number'
        ? raw.metalness
        : (catalogMatch?.metalness ?? 0.45),
    roughness:
      typeof raw.roughness === 'number'
        ? raw.roughness
        : (catalogMatch?.roughness ?? 0.25),
    scale:
      typeof raw.scale === 'number' && raw.scale > 0
        ? raw.scale
        : (catalogMatch?.baseScale ?? 0.16),
    position: pos,
    rotation: rot,
  };
}

function isTreeAccessoryContribution(raw) {
  const catalogId = raw?.catalogId || raw?.type;
  const decorationType = raw?.decorationType || raw?.category;
  return (
    catalogId === 'lights' ||
    catalogId === 'topper' ||
    decorationType === 'lights' ||
    decorationType === 'topper'
  );
}

function normalizeLightsConfig(raw) {
  const styleId = raw?.style || 'warm-white';
  const foundStyle = LIGHT_STYLES.find((s) => s.id === styleId);
  const colors = raw?.useCustomColor
    ? [raw.customColor || '#FFF3D6']
    : Array.isArray(raw?.colors) && raw.colors.length > 0
      ? raw.colors
      : foundStyle?.colors || ['#FFF3D6'];

  return {
    enabled: Boolean(raw?.enabled),
    style: styleId,
    colors,
    brightness: typeof raw?.brightness === 'number' ? raw.brightness : 1.0,
    glowIntensity: typeof raw?.glowIntensity === 'number' ? raw.glowIntensity : 1.35,
    density: typeof raw?.density === 'number' ? raw.density : 0.75,
  };
}

function normalizeTopperConfig(raw) {
  return {
    type: raw?.type || 'none',
    color: raw?.color || '#FACC15',
    colorModified: Boolean(raw?.colorModified),
    scale: typeof raw?.scale === 'number' && raw.scale > 0 ? raw.scale : 1,
    rotationY: typeof raw?.rotationY === 'number' ? raw.rotationY : 0,
    glowIntensity: typeof raw?.glowIntensity === 'number' ? raw.glowIntensity : 1.2,
  };
}

function detectHasCustomizations(config) {
  return Boolean(
    config.tree.type !== 'classic' ||
      config.tree.styleId !== 'classic-tree' ||
    config.tree.colorModified ||
      config.tree.trunkColorModified ||
      config.tree.frostAmount > 0.01 ||
      !config.tree.showTrunk ||
      Math.abs(config.tree.scale - 1) > 0.01 ||
      Math.abs(config.tree.widthScale - 1) > 0.01 ||
      config.ornaments.length > 0 ||
      config.lights.enabled ||
      config.topper.type !== 'none'
  );
}

/**
 * Serializes the user's personal workspace tree using existing Redux selectors.
 */
export function serializePersonalTreeForAR(state, targetHeightMeters = AR_DEFAULT_HEIGHT_METERS) {
  if (!state?.tree) {
    throw createARError(
      AR_ERROR_CODES.INVALID_CONFIG,
      'Personal tree state is not available in Redux store.'
    );
  }

  const ornaments = (state.ornaments?.items || [])
    .map(normalizeDecorationItem)
    .filter(Boolean);
  const lights = normalizeLightsConfig(state.ornaments?.lights);
  const topper = normalizeTopperConfig(state.topper);

  const config = {
    source: 'personal',
    treeId: 'personal-workspace',
    shareId: null,
    groupName: 'My Christmas Tree',
    targetHeightMeters: clampARHeightMeters(targetHeightMeters),
    environmentPreset: state.environment?.preset || 'classic-red',
    tree: {
      type: state.tree.type || 'classic',
      styleId: state.tree.styleId || 'classic-tree',
      color: state.tree.color || '#176B38',
      colorModified: Boolean(state.tree.colorModified),
      trunkColor: state.tree.trunkColor || '#4E3524',
      trunkColorModified: Boolean(state.tree.trunkColorModified),
      scale: Number(state.tree.scale ?? 1),
      widthScale: Number(state.tree.widthScale ?? 1),
      frostAmount: Number(state.tree.frostAmount ?? 0),
      branchDensity: Number(state.tree.branchDensity ?? 1),
      showTrunk: state.tree.showTrunk !== false,
      rotationY: Number(state.tree.rotationY ?? 0),
    },
    ornaments,
    lights,
    topper,
  };

  return {
    ...config,
    hasCustomizations: detectHasCustomizations(config),
  };
}

/**
 * Serializes a saved/shared tree (including wish ornaments) for AR.
 */
export function serializeSharedTreeForAR(
  sharedTree,
  targetHeightMeters = AR_DEFAULT_HEIGHT_METERS
) {
  if (!sharedTree || typeof sharedTree !== 'object') {
    throw createARError(
      AR_ERROR_CODES.INVALID_CONFIG,
      'Shared tree record is missing or invalid.'
    );
  }

  const tc = sharedTree.treeConfiguration || {};
  const widthScale = Number(tc.widthScale ?? 1);
  const treeId = sharedTree.sharedTreeId || sharedTree.id;
  const decorations = (Array.isArray(sharedTree.decorations) ? sharedTree.decorations : [])
    .filter((item) => !isTreeAccessoryContribution(item));
  const placedSoFar = [...decorations];
  const wishDecorations = (Array.isArray(sharedTree.wishDecorations)
    ? sharedTree.wishDecorations
    : []
  ).map((wishDecoration) => {
    if (Array.isArray(wishDecoration.position)) {
      const placed = { ...wishDecoration, isWishKeepsake: true };
      placedSoFar.push(placed);
      return placed;
    }
    const wishId = wishDecoration.wishId || wishDecoration.id;
    const placed = placeWishOrnamentOnTree({
      wishId,
      treeId,
      ornamentId: 'gold-ball',
      contributorId: wishDecoration.senderId || null,
      existingDecorations: placedSoFar,
      widthScale,
    });
    const keepsake = {
      ...placed,
      color: '#E7C35B',
      metalness: 0.72,
      roughness: 0.22,
      scale: 0.135,
      isWishKeepsake: true,
    };
    placedSoFar.push(keepsake);
    return keepsake;
  });
  const combinedDecorations = [
    ...decorations,
    ...wishDecorations,
  ]
    .map(normalizeDecorationItem)
    .filter(Boolean);

  const config = {
    source: 'shared',
    treeId,
    shareId: sharedTree.shareId || null,
    groupName: sharedTree.groupName || 'Shared Christmas Tree',
    targetHeightMeters: clampARHeightMeters(targetHeightMeters),
    environmentPreset: sharedTree.themeId || 'classic-red',
    tree: {
      type: tc.type || 'classic',
      styleId: tc.styleId || `${tc.treeStyle || 'classic'}-tree`,
      color: tc.color || tc.foliageColor || '#176B38',
      colorModified: Boolean(tc.colorModified),
      trunkColor: tc.trunkColor || '#4E3524',
      trunkColorModified: Boolean(
        tc.trunkColorModified ||
          (tc.trunkColor && tc.trunkColor.toLowerCase() !== '#4e3524')
      ),
      scale: Number(tc.scale ?? 1),
      widthScale,
      frostAmount: Number(tc.frostAmount ?? 0.04),
      branchDensity: Number(tc.branchDensity ?? 1),
      showTrunk: tc.showTrunk !== false,
      rotationY: Number(tc.rotationY ?? 0),
    },
    ornaments: combinedDecorations,
    lights: normalizeLightsConfig(sharedTree.lighting),
    topper: normalizeTopperConfig(sharedTree.topper),
  };

  return {
    ...config,
    hasCustomizations: detectHasCustomizations(config),
  };
}

/**
 * Unified serializer: resolves a specific shared/saved tree when requested,
 * or falls back to the personal workspace Redux state.
 */
export function serializeTreeForAR(
  state,
  { sharedTreeId = null, targetHeightMeters = AR_DEFAULT_HEIGHT_METERS } = {}
) {
  const savedTrees = state?.savedTrees?.trees || [];

  if (sharedTreeId) {
    const matched = savedTrees.find(
      (t) =>
        t.id === sharedTreeId ||
        t.sharedTreeId === sharedTreeId ||
        t.shareId === sharedTreeId
    );
    if (matched) {
      return serializeSharedTreeForAR(matched, targetHeightMeters);
    }
    throw createARError(
      AR_ERROR_CODES.INVALID_CONFIG,
      `Shared tree "${sharedTreeId}" could not be found.`
    );
  }

  return serializePersonalTreeForAR(state, targetHeightMeters);
}
