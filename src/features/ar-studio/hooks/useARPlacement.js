import { useCallback, useRef, useState } from 'react';
import { AR_DEFAULT_HEIGHT_METERS } from '../constants/arConstants.js';
import { clampARHeightMeters } from '../utils/arScale.js';

export const MIN_AR_SIZE_PERCENT = 25;
export const DEFAULT_AR_SIZE_PERCENT = 100;
export const MAX_AR_SIZE_PERCENT = 200;

export function clampSizePercent(percent) {
  const num = Number(percent);
  if (!Number.isFinite(num)) return DEFAULT_AR_SIZE_PERCENT;
  return Math.min(MAX_AR_SIZE_PERCENT, Math.max(MIN_AR_SIZE_PERCENT, Math.round(num)));
}

export function computeTouchDistance(t1, t2) {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

export function computeTouchAngle(t1, t2) {
  return Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX);
}

export function normalizeAngleDelta(delta) {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function radiansToDegrees360(rad) {
  const deg = Math.round(((Number(rad) || 0) * 180) / Math.PI);
  return ((deg % 360) + 360) % 360;
}

export function degreesToRadians(deg) {
  return ((Number(deg) || 0) * Math.PI) / 180;
}

export function computePinchSizePercent(startPercent, startDist, currentDist) {
  if (!Number.isFinite(startDist) || startDist <= 0 || !Number.isFinite(currentDist)) {
    return clampSizePercent(startPercent);
  }
  return clampSizePercent(startPercent * (currentDist / startDist));
}

/**
 * Projects screen-space drag (dx, dy) onto the camera-relative horizontal XZ plane,
 * keeping Y locked to the detected surface.
 */
export function computeHorizontalDragPosition({
  startPosition,
  dx,
  dy,
  cameraForwardXZ = [0, -1],
  sensitivity = 0.004,
}) {
  const rawFx = Number(cameraForwardXZ?.[0]) || 0;
  const rawFz = Number(cameraForwardXZ?.[1]) || 0;
  const len = Math.hypot(rawFx, rawFz);
  const fx = len > 1e-4 ? rawFx / len : 0;
  const fz = len > 1e-4 ? rawFz / len : -1;

  // Right vector on XZ plane = forward x up(0,1,0) = (-fz, fx)
  const rx = -fz;
  const rz = fx;

  const rightDelta = (Number(dx) || 0) * sensitivity;
  const forwardDelta = -(Number(dy) || 0) * sensitivity;

  return [
    startPosition[0] + rx * rightDelta + fx * forwardDelta,
    startPosition[1],
    startPosition[2] + rz * rightDelta + fz * forwardDelta,
  ];
}

/**
 * Manages surface-anchored AR tree transform (position, rotationY, sizePercent/heightMeters),
 * sliders, reset/remove/restore actions, and touch gestures (horizontal drag move, pinch size, two-finger twist).
 */
export function useARPlacement({
  defaultHeightMeters = AR_DEFAULT_HEIGHT_METERS,
  initialRotationY = 0,
  getCameraForwardXZ = null,
} = {}) {
  const baseHeight = clampARHeightMeters(defaultHeightMeters);
  const [placedTree, setPlacedTree] = useState(null); // { position, rotationY, sizePercent, heightMeters }
  const [isRemoved, setIsRemoved] = useState(false);
  const [transformMode, setTransformMode] = useState('move'); // 'move' | 'rotate' | 'scale'
  const liveTransformRef = useRef(null);
  const previewPosRef = useRef([0, -0.95, -2.5]);
  const gestureRef = useRef(null);

  const buildTransform = useCallback(
    (position, rotationY, sizePercent) => {
      const pct = clampSizePercent(sizePercent);
      return {
        position: [...position],
        rotationY,
        sizePercent: pct,
        heightMeters: Number(((baseHeight * pct) / 100).toFixed(3)),
      };
    },
    [baseHeight]
  );

  const initCameraPreview = useCallback(
    (previewPosition) => {
      if (!Array.isArray(previewPosition) || previewPosition.length !== 3) {
        return false;
      }
      previewPosRef.current = [...previewPosition];
      const next = buildTransform(
        previewPosition,
        initialRotationY,
        DEFAULT_AR_SIZE_PERCENT
      );
      liveTransformRef.current = next;
      setPlacedTree(next);
      setIsRemoved(false);
      return true;
    },
    [buildTransform, initialRotationY]
  );

  const setSizePercent = useCallback(
    (percent) => {
      const curr = liveTransformRef.current;
      if (!curr) return;
      const next = buildTransform(curr.position, curr.rotationY, percent);
      liveTransformRef.current = next;
      setPlacedTree(next);
    },
    [buildTransform, getCameraForwardXZ]
  );

  const applyAnchorDelta = useCallback((dx, dy, dz) => {
    previewPosRef.current = [
      previewPosRef.current[0] + dx,
      previewPosRef.current[1] + dy,
      previewPosRef.current[2] + dz,
    ];
    if (liveTransformRef.current) {
      const p = liveTransformRef.current.position;
      liveTransformRef.current = {
        ...liveTransformRef.current,
        position: [p[0] + dx, p[1] + dy, p[2] + dz],
      };
    }
  }, []);

  const setRotationDegrees = useCallback(
    (deg) => {
      const curr = liveTransformRef.current;
      if (!curr) return;
      const next = buildTransform(
        curr.position,
        degreesToRadians(deg),
        curr.sizePercent
      );
      liveTransformRef.current = next;
      setPlacedTree(next);
    },
    [buildTransform]
  );

  const resetPosition = useCallback(() => {
    const curr = liveTransformRef.current;
    if (!curr) return;
    const next = buildTransform(
      previewPosRef.current,
      curr.rotationY,
      curr.sizePercent
    );
    liveTransformRef.current = next;
    setPlacedTree(next);
  }, [buildTransform]);

  const resetRotation = useCallback(() => {
    const curr = liveTransformRef.current;
    if (!curr) return;
    const next = buildTransform(curr.position, initialRotationY, curr.sizePercent);
    liveTransformRef.current = next;
    setPlacedTree(next);
  }, [buildTransform, initialRotationY]);

  const resetScale = useCallback(() => {
    const curr = liveTransformRef.current;
    if (!curr) return;
    const next = buildTransform(
      curr.position,
      curr.rotationY,
      DEFAULT_AR_SIZE_PERCENT
    );
    liveTransformRef.current = next;
    setPlacedTree(next);
  }, [buildTransform]);

  const resetAll = useCallback(() => {
    const next = buildTransform(
      previewPosRef.current,
      initialRotationY,
      DEFAULT_AR_SIZE_PERCENT
    );
    liveTransformRef.current = next;
    setPlacedTree(next);
    setIsRemoved(false);
  }, [buildTransform, initialRotationY]);

  const removeTree = useCallback(() => {
    liveTransformRef.current = null;
    setPlacedTree(null);
    setIsRemoved(true);
    gestureRef.current = null;
  }, []);

  const restoreTree = useCallback(() => {
    const next = buildTransform(
      previewPosRef.current,
      initialRotationY,
      DEFAULT_AR_SIZE_PERCENT
    );
    liveTransformRef.current = next;
    setPlacedTree(next);
    setIsRemoved(false);
  }, [buildTransform, initialRotationY]);

  const handleTouchStart = useCallback(
    (e) => {
      const curr = liveTransformRef.current || placedTree;
      if (!curr || !e.touches) return;

      if (e.touches.length === 1) {
        gestureRef.current = {
          type: transformMode,
          moved: false,
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          startPosition: [...curr.position],
          startRotationY: curr.rotationY,
          startSizePercent: curr.sizePercent,
        };
      } else if (e.touches.length === 2) {
        gestureRef.current = {
          type: 'pinch_rotate',
          moved: false,
          sizeChanged: false,
          rotChanged: false,
          startDist: computeTouchDistance(e.touches[0], e.touches[1]),
          startAngle: computeTouchAngle(e.touches[0], e.touches[1]),
          startSizePercent: curr.sizePercent,
          startRotationY: curr.rotationY,
        };
      }
    },
    [placedTree, transformMode]
  );

  const handleTouchMove = useCallback(
    (e) => {
      const g = gestureRef.current;
      const curr = liveTransformRef.current;
      if (!g || !curr || !e.touches) return;

      if (e.touches.length === 2 && g.type === 'pinch_rotate') {
        const dist = computeTouchDistance(e.touches[0], e.touches[1]);
        const angle = computeTouchAngle(e.touches[0], e.touches[1]);
        const nextPct = computePinchSizePercent(
          g.startSizePercent,
          g.startDist,
          dist
        );
        const angleDelta = normalizeAngleDelta(angle - g.startAngle);
        if (Math.abs(dist - g.startDist) > 4) {
          g.moved = true;
          g.sizeChanged = true;
        }
        if (Math.abs(angleDelta) > 0.03) {
          g.moved = true;
          g.rotChanged = true;
        }
        liveTransformRef.current = buildTransform(
          curr.position,
          g.startRotationY - angleDelta,
          nextPct
        );
        return;
      }

      if (e.touches.length === 1) {
        const dx = e.touches[0].clientX - g.startX;
        const dy = e.touches[0].clientY - g.startY;
        if (Math.hypot(dx, dy) < 6) return;
        g.moved = true;

        if (g.type === 'move') {
          const forwardXZ =
            typeof getCameraForwardXZ === 'function'
              ? getCameraForwardXZ()
              : [0, -1];
          liveTransformRef.current = {
            ...curr,
            position: computeHorizontalDragPosition({
              startPosition: g.startPosition,
              dx,
              dy,
              cameraForwardXZ: forwardXZ,
            }),
          };
        } else if (g.type === 'rotate') {
          liveTransformRef.current = {
            ...curr,
            rotationY: g.startRotationY + dx * 0.01,
          };
        } else if (g.type === 'scale') {
          const nextPct = clampSizePercent(g.startSizePercent - dy * 0.35);
          liveTransformRef.current = buildTransform(
            curr.position,
            curr.rotationY,
            nextPct
          );
        }
      }
    },
    [buildTransform, getCameraForwardXZ]
  );

  const handleTouchEnd = useCallback(() => {
    const g = gestureRef.current;
    gestureRef.current = null;
    if (liveTransformRef.current) {
      setPlacedTree({ ...liveTransformRef.current });
    }
    if (!g?.moved) return null;
    if (g.type === 'pinch_rotate') {
      return g.sizeChanged ? 'scale' : g.rotChanged ? 'rotate' : null;
    }
    return g.type;
  }, []);

  return {
    placedTree,
    isRemoved,
    liveTransformRef,
    transformMode,
    setTransformMode,
    initCameraPreview,
    setSizePercent,
    setRotationDegrees,
    resetPosition,
    resetRotation,
    resetScale,
    resetAll,
    removeTree,
    restoreTree,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    applyAnchorDelta,
  };
}
