import { useCallback, useRef, useState } from 'react';
import {
  AR_DEFAULT_HEIGHT_METERS,
  AR_MAX_HEIGHT_METERS,
  AR_MIN_HEIGHT_METERS,
} from '../constants/arConstants.js';
import { clampARHeightMeters } from '../utils/arScale.js';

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

export function computePinchHeight(
  startHeight,
  startDist,
  currentDist,
  minMeters = AR_MIN_HEIGHT_METERS,
  maxMeters = AR_MAX_HEIGHT_METERS
) {
  if (!Number.isFinite(startDist) || startDist <= 0 || !Number.isFinite(currentDist)) {
    return clampARHeightMeters(startHeight);
  }
  const scaled = startHeight * (currentDist / startDist);
  return Math.min(maxMeters, Math.max(minMeters, scaled));
}

/**
 * Manages placed AR tree transform (position, rotationY, heightMeters),
 * placement modes ('none' | 'preview' | 'manual_editing' | 'manual_placed' | 'surface_placed' | 'removed'),
 * and touch gestures (one-finger move/rotate/scale, two-finger pinch scale & twist rotate).
 */
export function useARPlacement({
  defaultHeightMeters = AR_DEFAULT_HEIGHT_METERS,
  initialRotationY = 0,
} = {}) {
  const [placedTree, setPlacedTree] = useState(null); // { position, rotationY, heightMeters }
  const [placementMode, setPlacementMode] = useState('none');
  const [transformMode, setTransformMode] = useState('move'); // 'move' | 'rotate' | 'scale'
  const liveTransformRef = useRef(null);
  const anchorPosRef = useRef(null);
  const previewPosRef = useRef(null);
  const gestureRef = useRef(null);

  const initCameraPreview = useCallback(
    (previewPosition) => {
      if (!Array.isArray(previewPosition) || previewPosition.length !== 3) {
        return false;
      }
      const pos = [...previewPosition];
      previewPosRef.current = pos;
      const next = {
        position: pos,
        rotationY: initialRotationY,
        heightMeters: clampARHeightMeters(defaultHeightMeters),
      };
      liveTransformRef.current = next;
      setPlacedTree(next);
      setPlacementMode('preview');
      return true;
    },
    [defaultHeightMeters, initialRotationY]
  );

  const placeAtPose = useCallback(
    (hitPose) => {
      if (!hitPose?.valid || !Array.isArray(hitPose.position)) return false;
      const pos = [...hitPose.position];
      anchorPosRef.current = pos;
      const curr = liveTransformRef.current;
      const next = {
        position: pos,
        rotationY: curr?.rotationY ?? initialRotationY,
        heightMeters: clampARHeightMeters(
          curr?.heightMeters ?? defaultHeightMeters
        ),
      };
      liveTransformRef.current = next;
      setPlacedTree(next);
      setPlacementMode('surface_placed');
      return true;
    },
    [defaultHeightMeters, initialRotationY]
  );

  const enterManualPlacement = useCallback(() => {
    setPlacementMode('manual_editing');
    setTransformMode('move');
  }, []);

  const confirmManualPlacement = useCallback(() => {
    if (liveTransformRef.current) {
      setPlacedTree({ ...liveTransformRef.current });
    }
    setPlacementMode('manual_placed');
  }, []);

  const resetPosition = useCallback(
    (hitPose = null) => {
      setPlacedTree((prev) => {
        if (!prev) return prev;
        let targetPos = prev.position;
        if (placementMode === 'surface_placed') {
          targetPos =
            hitPose?.valid && Array.isArray(hitPose.position)
              ? [...hitPose.position]
              : anchorPosRef.current || prev.position;
        } else if (previewPosRef.current) {
          targetPos = [...previewPosRef.current];
        }
        const next = { ...prev, position: targetPos };
        liveTransformRef.current = next;
        return next;
      });
    },
    [placementMode]
  );

  const resetRotation = useCallback(() => {
    setPlacedTree((prev) => {
      if (!prev) return prev;
      const next = { ...prev, rotationY: initialRotationY };
      liveTransformRef.current = next;
      return next;
    });
  }, [initialRotationY]);

  const resetScale = useCallback(() => {
    setPlacedTree((prev) => {
      if (!prev) return prev;
      const next = { ...prev, heightMeters: clampARHeightMeters(defaultHeightMeters) };
      liveTransformRef.current = next;
      return next;
    });
  }, [defaultHeightMeters]);

  const removeTree = useCallback(() => {
    liveTransformRef.current = null;
    anchorPosRef.current = null;
    setPlacedTree(null);
    setPlacementMode('removed');
    gestureRef.current = null;
  }, []);

  const handleTouchStart = useCallback(
    (e) => {
      const curr = liveTransformRef.current || placedTree;
      if (!curr || !e.touches) return;

      if (e.touches.length === 1) {
        gestureRef.current = {
          type: transformMode,
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          startPosition: [...curr.position],
          startRotationY: curr.rotationY,
          startHeight: curr.heightMeters,
        };
      } else if (e.touches.length === 2) {
        gestureRef.current = {
          type: 'pinch_rotate',
          startDist: computeTouchDistance(e.touches[0], e.touches[1]),
          startAngle: computeTouchAngle(e.touches[0], e.touches[1]),
          startHeight: curr.heightMeters,
          startRotationY: curr.rotationY,
        };
      }
    },
    [placedTree, transformMode]
  );

  const handleTouchMove = useCallback(
    (e, hitPose = null) => {
      const g = gestureRef.current;
      const curr = liveTransformRef.current;
      if (!g || !curr || !e.touches) return;

      if (e.touches.length === 2 && g.type === 'pinch_rotate') {
        const dist = computeTouchDistance(e.touches[0], e.touches[1]);
        const angle = computeTouchAngle(e.touches[0], e.touches[1]);
        const nextHeight = computePinchHeight(g.startHeight, g.startDist, dist);
        const angleDelta = normalizeAngleDelta(angle - g.startAngle);
        liveTransformRef.current = {
          ...curr,
          heightMeters: nextHeight,
          rotationY: g.startRotationY - angleDelta,
        };
        return;
      }

      if (e.touches.length === 1) {
        const dx = e.touches[0].clientX - g.startX;
        const dy = e.touches[0].clientY - g.startY;
        if (Math.hypot(dx, dy) < 6) return;

        if (g.type === 'move') {
          if (
            placementMode === 'surface_placed' &&
            hitPose?.valid &&
            Array.isArray(hitPose.position)
          ) {
            liveTransformRef.current = { ...curr, position: [...hitPose.position] };
          } else {
            // Virtual/manual move works without a surface hit-test
            liveTransformRef.current = {
              ...curr,
              position: [
                g.startPosition[0] + dx * 0.0035,
                g.startPosition[1] - dy * 0.0025,
                g.startPosition[2],
              ],
            };
          }
        } else if (g.type === 'rotate') {
          liveTransformRef.current = { ...curr, rotationY: g.startRotationY + dx * 0.008 };
        } else if (g.type === 'scale') {
          liveTransformRef.current = {
            ...curr,
            heightMeters: clampARHeightMeters(g.startHeight - dy * 0.004),
          };
        }
      }
    },
    [placementMode]
  );

  const handleTouchEnd = useCallback(() => {
    gestureRef.current = null;
    if (liveTransformRef.current) {
      setPlacedTree({ ...liveTransformRef.current });
    }
  }, []);

  return {
    placedTree,
    placementMode,
    liveTransformRef,
    transformMode,
    setTransformMode,
    initCameraPreview,
    placeAtPose,
    enterManualPlacement,
    confirmManualPlacement,
    resetPosition,
    resetRotation,
    resetScale,
    removeTree,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
