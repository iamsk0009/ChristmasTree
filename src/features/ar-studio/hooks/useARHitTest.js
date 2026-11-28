import { useCallback, useEffect, useRef } from 'react';

/**
 * Extracts a floor-aligned pose from an XRFrame using an active XRHitTestSource.
 * Pure helper so hit-test pose extraction can be unit-tested with mock XR objects.
 */
export function extractXRHitTestPose(xrFrame, hitTestSource, referenceSpace) {
  if (!xrFrame || !hitTestSource || !referenceSpace) {
    return { valid: false, position: null, orientation: null };
  }

  let results;
  try {
    results = xrFrame.getHitTestResults(hitTestSource);
  } catch {
    return { valid: false, position: null, orientation: null };
  }

  if (!results || results.length === 0) {
    return { valid: false, position: null, orientation: null };
  }

  const pose = results[0].getPose(referenceSpace);
  if (!pose?.transform) {
    return { valid: false, position: null, orientation: null };
  }

  const { position, orientation } = pose.transform;
  return {
    valid: true,
    position: [position.x, position.y, position.z],
    orientation: [orientation.x, orientation.y, orientation.z, orientation.w],
  };
}

/**
 * Manages the WebXR XRHitTestSource lifecycle for real-world surface detection.
 */
export function useARHitTest() {
  const hitTestSourceRef = useRef(null);
  const referenceSpaceRef = useRef(null);
  const hitPoseRef = useRef({ valid: false, position: null, orientation: null });

  const cancelHitTest = useCallback(() => {
    if (hitTestSourceRef.current) {
      try {
        hitTestSourceRef.current.cancel();
      } catch {
        // Ignore if session already ended
      }
      hitTestSourceRef.current = null;
    }
    referenceSpaceRef.current = null;
    hitPoseRef.current = { valid: false, position: null, orientation: null };
  }, []);

  const initHitTest = useCallback(
    async (xrSession) => {
      cancelHitTest();
      if (!xrSession || typeof xrSession.requestHitTestSource !== 'function') {
        throw new Error('WebXR hit-test API is unavailable on this session.');
      }

      const viewerSpace = await xrSession.requestReferenceSpace('viewer');
      const localSpace = await xrSession.requestReferenceSpace('local');
      const source = await xrSession.requestHitTestSource({ space: viewerSpace });

      hitTestSourceRef.current = source;
      referenceSpaceRef.current = localSpace;
      return source;
    },
    [cancelHitTest]
  );

  const updateHitTest = useCallback((xrFrame) => {
    if (!xrFrame || !hitTestSourceRef.current || !referenceSpaceRef.current) {
      hitPoseRef.current = { valid: false, position: null, orientation: null };
      return hitPoseRef.current;
    }

    const next = extractXRHitTestPose(
      xrFrame,
      hitTestSourceRef.current,
      referenceSpaceRef.current
    );
    hitPoseRef.current = next;
    return next;
  }, []);

  useEffect(() => cancelHitTest, [cancelHitTest]);

  return {
    hitPoseRef,
    initHitTest,
    updateHitTest,
    cancelHitTest,
  };
}
