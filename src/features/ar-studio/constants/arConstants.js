/**
 * Isolated constants for Christmas AR Studio.
 */

export const AR_BASE_GLB_PATH = '/models/christmas-tree/christmas-tree-ar.glb';
export const AR_BASE_USDZ_PATH = '/models/christmas-tree/christmas-tree-ar.usdz';
export const AR_PREVIEW_IMAGE_PATH = '/models/christmas-tree/christmas-tree-ar-preview.webp';

// Creator tree height in Three.js units vs baked AR base model height in meters
export const CREATOR_NORMALIZED_HEIGHT = 4.4;
export const AR_BASE_MODEL_HEIGHT_METERS = 1.8;
export const AR_DEFAULT_HEIGHT_METERS = 1.8;
// Reduce the whole Quick Look hierarchy while leaving shared AR/WebXR sizing unchanged.
export const IOS_AR_SCALE_FACTOR = 0.78;
export const AR_MIN_HEIGHT_METERS = 0.35;
export const AR_MAX_HEIGHT_METERS = 2.6;

export const AR_HEIGHT_PRESETS = [
  { id: 'tabletop', label: 'Tabletop', meters: 0.55 },
  { id: 'standard', label: 'Living Room', meters: 1.8 },
  { id: 'grand', label: 'Grand Tree', meters: 2.2 },
];

export const AR_EXPORT_MAX_TRIANGLES = 250000;
export const AR_EXPORT_MAX_BYTES = 18 * 1024 * 1024;

export const AR_ERROR_CODES = {
  MISSING_ASSET: 'MISSING_ASSET',
  INVALID_CONFIG: 'INVALID_CONFIG',
  UNSUPPORTED_DEVICE: 'UNSUPPORTED_DEVICE',
  EXPORT_FAILED: 'EXPORT_FAILED',
  MEMORY_LIMIT: 'MEMORY_LIMIT',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  NETWORK_FAILURE: 'NETWORK_FAILURE',
};
