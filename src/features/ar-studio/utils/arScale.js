import * as THREE from 'three';
import {
  AR_BASE_MODEL_HEIGHT_METERS,
  AR_DEFAULT_HEIGHT_METERS,
  AR_MAX_HEIGHT_METERS,
  AR_MIN_HEIGHT_METERS,
  CREATOR_NORMALIZED_HEIGHT,
} from '../constants/arConstants.js';

/**
 * Clamps a requested real-world tree height (in meters) to safe indoor AR bounds.
 */
export function clampARHeightMeters(heightMeters = AR_DEFAULT_HEIGHT_METERS) {
  const numeric = Number(heightMeters);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return AR_DEFAULT_HEIGHT_METERS;
  }
  return Math.min(AR_MAX_HEIGHT_METERS, Math.max(AR_MIN_HEIGHT_METERS, numeric));
}

/**
 * Converts a coordinate or distance from the 4.4-unit creator space into real-world meters.
 */
export function creatorUnitsToARMeters(
  units,
  targetHeightMeters = AR_DEFAULT_HEIGHT_METERS
) {
  const safeHeight = clampARHeightMeters(targetHeightMeters);
  return (Number(units) || 0) * (safeHeight / CREATOR_NORMALIZED_HEIGHT);
}

/**
 * Computes the uniform scale factor for christmas-tree-ar.* (baked at 1.80m tall).
 */
export function arScaleFactorFromHeight(
  targetHeightMeters = AR_DEFAULT_HEIGHT_METERS,
  baseModelHeightMeters = AR_BASE_MODEL_HEIGHT_METERS
) {
  const safeTarget = clampARHeightMeters(targetHeightMeters);
  const safeBase =
    Number.isFinite(baseModelHeightMeters) && baseModelHeightMeters > 0
      ? baseModelHeightMeters
      : AR_BASE_MODEL_HEIGHT_METERS;
  return safeTarget / safeBase;
}

/**
 * Computes real-world AR transform [scale, position, rotation] anchored at Y = 0 floor.
 */
export function computeTreeARTransform({
  targetHeightMeters = AR_DEFAULT_HEIGHT_METERS,
  treeScale = 1,
  widthScale = 1,
  rotationY = 0,
  baseModelHeightMeters = AR_BASE_MODEL_HEIGHT_METERS,
} = {}) {
  const baseFactor = arScaleFactorFromHeight(
    targetHeightMeters,
    baseModelHeightMeters
  );
  const safeTreeScale =
    Number.isFinite(Number(treeScale)) && Number(treeScale) > 0
      ? Number(treeScale)
      : 1;
  const safeWidthScale =
    Number.isFinite(Number(widthScale)) && Number(widthScale) > 0
      ? Number(widthScale)
      : 1;
  const safeRotationY = Number.isFinite(Number(rotationY)) ? Number(rotationY) : 0;

  const yScale = baseFactor * safeTreeScale;
  const xzScale = yScale * safeWidthScale;

  return {
    scale: [xzScale, yScale, xzScale],
    position: [0, 0, 0],
    rotation: [0, safeRotationY, 0],
    effectiveHeightMeters: Number(
      (clampARHeightMeters(targetHeightMeters) * safeTreeScale).toFixed(3)
    ),
  };
}

/**
 * Shifts a Three.js Group/Object3D so its lowest vertex rests cleanly on Y = 0
 * and its bounding box is centered on X = 0, Z = 0.
 */
export function alignGroupToFloor(object3D) {
  if (!object3D) return null;
  object3D.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object3D);
  if (box.isEmpty()) return box;

  const center = new THREE.Vector3();
  box.getCenter(center);

  object3D.position.x -= center.x;
  object3D.position.y -= box.min.y;
  object3D.position.z -= center.z;
  object3D.updateMatrixWorld(true);

  return new THREE.Box3().setFromObject(object3D);
}
