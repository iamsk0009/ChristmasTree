/**
 * Recursive Firestore payload sanitizer & canonical tree configuration helpers.
 * Prevents "Unsupported field value: undefined" errors on setDoc/updateDoc.
 */

export const CANONICAL_DEFAULT_TREE_CONFIGURATION = {
  type: 'classic',
  styleId: 'classic-tree',
  color: '#176B38',
  colorModified: false,
  trunkColor: '#4e3524',
  trunkColorModified: false,
  scale: 1,
  widthScale: 1,
  frostAmount: 0,
  branchDensity: 1,
  showTrunk: true,
  rotationY: 0,
};

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively removes undefined values (and non-finite numbers like NaN/Infinity)
 * from plain objects and arrays while preserving Firestore sentinels (serverTimestamp,
 * Timestamp, Date, etc.).
 */
export function sanitizeFirestorePayload(value) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeFirestorePayload(item))
      .filter((item) => item !== undefined);
  }

  if (!isPlainObject(value)) {
    // Preserve Firestore FieldValue / Timestamp / Date instances as-is
    return value;
  }

  const out = {};
  for (const [key, rawVal] of Object.entries(value)) {
    const cleaned = sanitizeFirestorePayload(rawVal);
    if (cleaned !== undefined) {
      out[key] = cleaned;
    }
  }
  return out;
}

/**
 * Sanitizes a treeConfiguration object, optionally filling missing keys from
 * CANONICAL_DEFAULT_TREE_CONFIGURATION (used on document creation).
 */
export function sanitizeTreeConfiguration(
  treeConfiguration,
  { includeDefaults = false } = {}
) {
  const cleaned =
    treeConfiguration && typeof treeConfiguration === 'object'
      ? sanitizeFirestorePayload(treeConfiguration)
      : {};

  if (!includeDefaults) {
    return cleaned || {};
  }

  return sanitizeFirestorePayload({
    ...CANONICAL_DEFAULT_TREE_CONFIGURATION,
    ...(cleaned || {}),
  });
}
