import {
  selectBranchDensity,
  selectColorModified,
  selectFrostAmount,
  selectShowTrunk,
  selectTreeColor,
  selectTreeRotation,
  selectTreeScale,
  selectTreeStyleId,
  selectTreeType,
  selectTreeWidthScale,
  selectTrunkColor,
  selectTrunkColorModified,
} from '../../tree/treeSlice.js';
import {
  selectLightsConfig,
  selectOrnamentItems,
} from '../../ornaments/ornamentSlice.js';
import { selectTopperState } from '../../topper/topperSlice.js';
import { selectEnvironmentPreset } from '../../environment/environmentSlice.js';
import {
  selectActiveSharedTreeId,
  selectSavedTrees,
} from '../../savedTrees/savedTreesSlice.js';
import { DECORATION_ITEMS, LIGHT_STYLES } from '../../../data/decorationCatalog.js';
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

  const ornaments = (selectOrnamentItems(state) || [])
    .map(normalizeDecorationItem)
    .filter(Boolean);
  const lights = normalizeLightsConfig(selectLightsConfig(state));
  const topper = normalizeTopperConfig(selectTopperState(state));

  const config = {
    source: 'personal',
    treeId: 'personal-workspace',
    shareId: null,
    groupName: 'My Christmas Tree',
    targetHeightMeters: clampARHeightMeters(targetHeightMeters),
    environmentPreset: selectEnvironmentPreset(state) || 'classic-red',
    tree: {
      type: selectTreeType(state) || 'classic',
      styleId: selectTreeStyleId(state) || 'classic-tree',
      color: selectTreeColor(state) || '#176B38',
      colorModified: Boolean(selectColorModified(state)),
      trunkColor: selectTrunkColor(state) || '#4E3524',
      trunkColorModified: Boolean(selectTrunkColorModified(state)),
      scale: Number(selectTreeScale(state) ?? 1),
      widthScale: Number(selectTreeWidthScale(state) ?? 1),
      frostAmount: Number(selectFrostAmount(state) ?? 0),
      branchDensity: Number(selectBranchDensity(state) ?? 1),
      showTrunk: selectShowTrunk(state) !== false,
      rotationY: Number(selectTreeRotation(state) ?? 0),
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
  const combinedDecorations = [
    ...(Array.isArray(sharedTree.decorations) ? sharedTree.decorations : []),
    ...(Array.isArray(sharedTree.wishDecorations) ? sharedTree.wishDecorations : []),
  ]
    .map(normalizeDecorationItem)
    .filter(Boolean);

  const config = {
    source: 'shared',
    treeId: sharedTree.sharedTreeId || sharedTree.id,
    shareId: sharedTree.shareId || null,
    groupName: sharedTree.groupName || 'Shared Christmas Tree',
    targetHeightMeters: clampARHeightMeters(targetHeightMeters),
    environmentPreset: sharedTree.themeId || 'classic-red',
    tree: {
      type: tc.treeStyle || 'classic',
      styleId: `${tc.treeStyle || 'classic'}-tree`,
      color: tc.foliageColor || '#176B38',
      colorModified: Boolean(tc.colorModified),
      trunkColor: tc.trunkColor || '#4E3524',
      trunkColorModified: Boolean(tc.trunkColor && tc.trunkColor !== '#4E3524'),
      scale: Number(tc.scale ?? 1),
      widthScale: Number(tc.widthScale ?? 1),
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
  const savedTrees = selectSavedTrees(state) || [];
  const activeId = sharedTreeId || selectActiveSharedTreeId(state);

  if (activeId) {
    const matched = savedTrees.find(
      (t) =>
        t.id === activeId ||
        t.sharedTreeId === activeId ||
        t.shareId === activeId
    );
    if (matched) {
      return serializeSharedTreeForAR(matched, targetHeightMeters);
    }
    if (sharedTreeId) {
      throw createARError(
        AR_ERROR_CODES.INVALID_CONFIG,
        `Shared tree "${sharedTreeId}" could not be found.`
      );
    }
  }

  return serializePersonalTreeForAR(state, targetHeightMeters);
}
