import { sanitizeFirestorePayload, sanitizeTreeConfiguration } from './firestoreSanitizer.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function sanitizePublicDisplayName(name, fallback = 'Host') {
  const trimmed = String(name || '').trim().slice(0, 60);
  if (!trimmed || EMAIL_PATTERN.test(trimmed)) return fallback;
  return trimmed;
}

export function sanitizePublicLighting(lighting) {
  if (!lighting || typeof lighting !== 'object') return null;
  const allowed = {};
  const keys = [
    'enabled',
    'style',
    'colors',
    'color',
    'customColor',
    'useCustomColor',
    'brightness',
    'glowIntensity',
    'density',
    'pointColor',
  ];
  for (const k of keys) {
    if (k in lighting && lighting[k] !== undefined) {
      allowed[k] = lighting[k];
    }
  }
  return sanitizeFirestorePayload(allowed);
}

export function sanitizePublicTopper(topper) {
  if (!topper || typeof topper !== 'object') return null;
  const allowed = {};
  const keys = ['type', 'color', 'colorModified', 'scale', 'rotationY', 'glowIntensity'];
  for (const k of keys) {
    if (k in topper && topper[k] !== undefined) {
      allowed[k] = topper[k];
    }
  }
  return sanitizeFirestorePayload(allowed);
}

export function sanitizePublicOrnamentDoc(id, data = {}) {
  if (!data || typeof data !== 'object' || data.status === 'deleted') return null;
  const payload = {
    id: id || data.id,
    catalogId: data.catalogId || data.shape || data.decorationType || 'classic-bauble',
    shape: data.shape || data.decorationType || data.catalogId || 'bauble',
    decorationType: data.decorationType || data.shape || 'bauble',
    name: data.name || 'Ornament',
    color: data.color || '#D6AD43',
    position: Array.isArray(data.position) ? data.position : [0, 1.5, 0.8],
    rotation: Array.isArray(data.rotation) ? data.rotation : [0, 0, 0],
    scale: typeof data.scale === 'number' && Number.isFinite(data.scale) ? data.scale : 1,
    metalness: typeof data.metalness === 'number' && Number.isFinite(data.metalness) ? data.metalness : 0.3,
    roughness: typeof data.roughness === 'number' && Number.isFinite(data.roughness) ? data.roughness : 0.4,
    status: 'active',
  };
  return sanitizeFirestorePayload(payload);
}

export function buildPublicLeaderboardPayload(
  treeId,
  treeData = {},
  updatedAtValue = null,
  { projectionReady = true } = {}
) {
  const safeTree = treeData && typeof treeData === 'object' ? treeData : {};
  const payload = {
    treeId,
    shareId: safeTree.shareId || treeId,
    groupName: safeTree.groupName || safeTree.treeName || 'Shared Christmas Tree',
    treeName: safeTree.treeName || safeTree.groupName || 'Shared Christmas Tree',
    ownerName: sanitizePublicDisplayName(safeTree.ownerName, 'Host'),
    themeId: safeTree.themeId || 'classic-red',
    themeLabel: safeTree.themeLabel || 'Classic Red & Gold',
    treeType: safeTree.treeType || safeTree.treeConfiguration?.type || 'classic',
    treeConfiguration: sanitizeTreeConfiguration(safeTree.treeConfiguration, {
      includeDefaults: true,
    }),
    lighting: sanitizePublicLighting(safeTree.lighting),
    topper: sanitizePublicTopper(safeTree.topper),
    previewVersion:
      typeof safeTree.previewVersion === 'number' && Number.isFinite(safeTree.previewVersion)
        ? safeTree.previewVersion
        : 0,
    activeContributorCount:
      typeof safeTree.activeContributorCount === 'number' &&
      Number.isFinite(safeTree.activeContributorCount)
        ? Math.max(0, Math.floor(safeTree.activeContributorCount))
        : 0,
    ornamentCount:
      typeof safeTree.ornamentCount === 'number' && Number.isFinite(safeTree.ornamentCount)
        ? Math.max(0, Math.floor(safeTree.ornamentCount))
        : 0,
    projectionReady: Boolean(projectionReady),
    updatedAt: updatedAtValue || safeTree.updatedAt || null,
  };
  return sanitizeFirestorePayload(payload);
}

export function isEligiblePublicLeaderboardTree(data = {}) {
  if (!data || typeof data !== 'object') return false;
  if (data.deleting === true) return false;
  // Projection docs in publicLeaderboard/{treeId} have treeId and omit internal flags;
  // raw tree docs must satisfy all four explicit eligibility flags.
  const isProjectionDoc = Boolean(data.treeId && !('ownerId' in data) && !('memberIds' in data));
  if (isProjectionDoc) {
    if (data.projectionReady !== true) return false;
  } else {
    if (data.isShared !== true) return false;
    if (data.visibility !== 'public') return false;
    if (data.leaderboardOptIn !== true) return false;
    if (data.countersReconciled !== true) return false;
  }
  if (
    typeof data.activeContributorCount !== 'number' ||
    !Number.isFinite(data.activeContributorCount) ||
    data.activeContributorCount < 0
  ) {
    return false;
  }
  if (
    typeof data.ornamentCount !== 'number' ||
    !Number.isFinite(data.ornamentCount) ||
    data.ornamentCount < 0
  ) {
    return false;
  }
  return true;
}

/**
 * Normalizes a publicLeaderboard/{treeId} document (or eligible projection) for UI rendering.
 * Never passes through private membership, UIDs, emails, or share tokens.
 */
export function serializePublicLeaderboardTree(docId, data = {}) {
  if (!isEligiblePublicLeaderboardTree(data)) return null;

  const toIso = (val) => {
    if (!val) return null;
    if (typeof val?.toDate === 'function') return val.toDate().toISOString();
    if (typeof val === 'string') return val;
    return null;
  };
  const toMs = (val) => {
    if (!val) return 0;
    if (typeof val?.toMillis === 'function') return val.toMillis();
    if (typeof val === 'string') return Date.parse(val) || 0;
    return 0;
  };

  const activeContributorCount = Math.floor(data.activeContributorCount);
  const ornamentCount = Math.floor(data.ornamentCount);
  const updatedAt = toIso(data.updatedAt);
  const updatedTs = toMs(data.updatedAt) || 0;

  return {
    id: docId,
    treeId: data.treeId || docId,
    sharedTreeId: docId,
    shareId: data.shareId || docId,
    groupName: data.groupName || data.treeName || 'Shared Christmas Tree',
    treeName: data.treeName || data.groupName || 'Shared Christmas Tree',
    ownerName: sanitizePublicDisplayName(data.ownerName, 'Host'),
    treeType: data.treeType || data.treeConfiguration?.type || 'classic',
    themeId: data.themeId || 'classic-red',
    themeLabel: data.themeLabel || 'Classic Red & Gold',
    environment: { preset: data.themeId || 'classic-red', snowfallEnabled: false },
    treeConfiguration: sanitizeTreeConfiguration(data.treeConfiguration, {
      includeDefaults: true,
    }),
    lighting: sanitizePublicLighting(data.lighting),
    topper: sanitizePublicTopper(data.topper),
    isShared: true,
    visibility: 'public',
    leaderboardOptIn: true,
    countersReconciled: true,
    isPublicProjection: true,
    activeContributorCount,
    ornamentCount,
    uniqueContributorCount: activeContributorCount,
    contributionCount: ornamentCount,
    previewVersion: typeof data.previewVersion === 'number' ? data.previewVersion : 0,
    updatedAt,
    updatedTs,
    lastUpdated: updatedAt ? new Date(updatedAt).toLocaleDateString() : 'Synced',
  };
}

export function rankLeaderboardTrees(trees = []) {
  return [...(Array.isArray(trees) ? trees : [])].sort((a, b) => {
    const contribDiff = (b?.activeContributorCount ?? -1) - (a?.activeContributorCount ?? -1);
    if (contribDiff !== 0) return contribDiff;
    const ornDiff = (b?.ornamentCount ?? -1) - (a?.ornamentCount ?? -1);
    if (ornDiff !== 0) return ornDiff;
    return (b?.updatedTs ?? 0) - (a?.updatedTs ?? 0);
  });
}
