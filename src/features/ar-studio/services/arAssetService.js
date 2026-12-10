import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  AR_BASE_GLB_PATH,
  AR_BASE_USDZ_PATH,
  AR_ERROR_CODES,
  AR_PREVIEW_IMAGE_PATH,
} from '../constants/arConstants.js';
import { createARError, normalizeARError } from '../utils/arErrors.js';

const baseSceneCache = new Map();

export function resolveBaseARAssets() {
  return {
    glbUrl: AR_BASE_GLB_PATH,
    usdzUrl: AR_BASE_USDZ_PATH,
    previewUrl: AR_PREVIEW_IMAGE_PATH,
  };
}

/**
 * Validates that a static AR asset exists and is reachable over HTTP.
 */
export async function validateAssetAvailability(
  url,
  { fetchFn = typeof fetch === 'function' ? fetch : null } = {}
) {
  if (!url || typeof url !== 'string') {
    throw createARError(AR_ERROR_CODES.MISSING_ASSET, 'Invalid AR asset URL.');
  }
  if (!fetchFn) {
    return { url, ok: true, skippedNetworkCheck: true };
  }

  try {
    const res = await fetchFn(url, { method: 'HEAD' });
    if (!res.ok) {
      throw createARError(
        AR_ERROR_CODES.MISSING_ASSET,
        `AR asset missing or unreachable (${res.status}): ${url}`
      );
    }
    return {
      url,
      ok: true,
      contentType: res.headers?.get?.('content-type') || null,
      contentLength: Number(res.headers?.get?.('content-length') || 0) || null,
    };
  } catch (err) {
    throw normalizeARError(err, AR_ERROR_CODES.NETWORK_FAILURE);
  }
}

/**
 * Deep-clones a Three.js Group with independent material instances so
 * cached GLB scenes and materials are never mutated.
 */
export function cloneTreeGroupSafely(sourceGroup) {
  if (!sourceGroup) {
    throw createARError(
      AR_ERROR_CODES.MISSING_ASSET,
      'Cannot clone an empty 3D tree group.'
    );
  }
  const cloned = sourceGroup.clone(true);
  const matCloneMap = new Map();
  const geometryCloneMap = new Map();
  const textureCloneMap = new Map();

  const cloneMaterial = (material) => {
    if (!material) return material;
    if (!matCloneMap.has(material.uuid)) {
      const materialClone = material.clone();
      Object.entries(materialClone).forEach(([key, value]) => {
        if (!value?.isTexture) return;
        if (!textureCloneMap.has(value.uuid)) {
          textureCloneMap.set(value.uuid, value.clone());
        }
        materialClone[key] = textureCloneMap.get(value.uuid);
      });
      matCloneMap.set(material.uuid, materialClone);
    }
    return matCloneMap.get(material.uuid);
  };

  cloned.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.geometry) {
      if (!geometryCloneMap.has(obj.geometry.uuid)) {
        geometryCloneMap.set(obj.geometry.uuid, obj.geometry.clone());
      }
      obj.geometry = geometryCloneMap.get(obj.geometry.uuid);
    }
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(cloneMaterial);
    } else if (obj.material) {
      obj.material = cloneMaterial(obj.material);
    }
  });

  return cloned;
}

/**
 * Loads the optimized base AR GLB safely, caching the parsed template
 * and always returning an isolated clone with cloned materials.
 */
export async function loadBaseARScene({
  url = AR_BASE_GLB_PATH,
  loader = null,
} = {}) {
  if (!url) {
    throw createARError(AR_ERROR_CODES.MISSING_ASSET, 'Base AR GLB path is missing.');
  }

  if (!baseSceneCache.has(url)) {
    const gltfLoader = loader || new GLTFLoader();
    const loadPromise = new Promise((resolve, reject) => {
      gltfLoader.load(
        url,
        (gltf) => {
          if (!gltf?.scene) {
            reject(
              createARError(
                AR_ERROR_CODES.MISSING_ASSET,
                `Loaded GLTF at ${url} contained no scene.`
              )
            );
            return;
          }
          resolve(gltf.scene);
        },
        undefined,
        (err) => {
          baseSceneCache.delete(url);
          reject(normalizeARError(err, AR_ERROR_CODES.MISSING_ASSET));
        }
      );
    });
    baseSceneCache.set(url, loadPromise);
  }

  const templateScene = await baseSceneCache.get(url);
  return cloneTreeGroupSafely(templateScene);
}

/**
 * Explicitly distinguishes between serving static pre-built AR assets
 * vs generating a customized export for the user's tree.
 */
export function resolveARAssetMode(serializedConfig, capability) {
  if (!serializedConfig) {
    throw createARError(
      AR_ERROR_CODES.INVALID_CONFIG,
      'Tree configuration is required to resolve AR asset mode.'
    );
  }

  const baseAssets = resolveBaseARAssets();
  const needsCustomizedExport = Boolean(serializedConfig.hasCustomizations);

  if (!needsCustomizedExport) {
    return {
      mode: 'static_base',
      requiresExport: false,
      assetUrls: baseAssets,
      reason: 'Tree uses default configuration; static optimized AR asset matches.',
    };
  }

  if (capability?.recommendedMode === 'scene_viewer') {
    return {
      mode: 'customized_export_limited',
      requiresExport: true,
      assetUrls: baseAssets,
      reason:
        'Google Scene Viewer requires an HTTPS GLB URL and cannot load client-generated Blob exports. Live customized trees require WebXR or hosted export.',
    };
  }

  return {
    mode: 'customized_export',
    requiresExport: true,
    assetUrls: baseAssets,
    reason:
      'Tree contains user customizations (colors, frost, ornaments, lights, or topper) and must be assembled/exported dynamically.',
  };
}

/**
 * Releases cached GLB scene templates and their geometries/materials.
 */
export function clearARAssetCache() {
  baseSceneCache.forEach(async (promise) => {
    try {
      const scene = await promise;
      scene?.traverse?.((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose?.();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m?.dispose?.());
          } else {
            obj.material?.dispose?.();
          }
        }
      });
    } catch {
      // Ignore failed cache entries during cleanup
    }
  });
  baseSceneCache.clear();
}
