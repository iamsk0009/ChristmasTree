import { useCallback, useEffect, useRef } from 'react';

/**
 * Extracts a floor-aligned pose from an XRFrame into an existing target object
 * to avoid per-frame allocations inside the WebXR render loop.
 */
export function extractXRHitTestPose(
  xrFrame,
  hitTestSource,
  referenceSpace,
  target = null
) {
  const out = target || {
    valid: false,
    position: [0, 0, 0],
    orientation: [0, 0, 0, 1],
  };

  if (!xrFrame || !hitTestSource || !referenceSpace) {
    out.valid = false;
    return out;
  }

  let results;
  try {
    results = xrFrame.getHitTestResults(hitTestSource);
  } catch {
    out.valid = false;
    return out;
  }

  if (!results || results.length === 0) {
    out.valid = false;
    return out;
  }

  const pose = results[0].getPose(referenceSpace);
  if (!pose?.transform) {
    out.valid = false;
    return out;
  }

  const { position, orientation } = pose.transform;
  // Filter to horizontal surfaces (floors, tables, countertops, shelves) via local +Y normal
  // normalY = 1 - 2 * (qx^2 + qz^2) without allocating Vector3/Quaternion objects
  const normalY =
    1 - 2 * (orientation.x * orientation.x + orientation.z * orientation.z);
  if (normalY < 0.7) {
    out.valid = false;
    return out;
  }

  out.valid = true;
  out.position[0] = position.x;
  out.position[1] = position.y;
  out.position[2] = position.z;
  out.orientation[0] = orientation.x;
  out.orientation[1] = orientation.y;
  out.orientation[2] = orientation.z;
  out.orientation[3] = orientation.w;
  return out;
}

/**
 * Manages the WebXR XRHitTestSource lifecycle for real-world surface detection.
 */
export function useARHitTest() {
  const hitTestSourceRef = useRef(null);
  const referenceSpaceRef = useRef(null);
  const hitPoseRef = useRef({
    valid: false,
    position: [0, 0, 0],
    orientation: [0, 0, 0, 1],
  });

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
    hitPoseRef.current.valid = false;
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
    return extractXRHitTestPose(
      xrFrame,
      hitTestSourceRef.current,
      referenceSpaceRef.current,
      hitPoseRef.current
    );
  }, []);

  useEffect(() => cancelHitTest, [cancelHitTest]);

  return {
    hitPoseRef,
    initHitTest,
    updateHitTest,
    cancelHitTest,
  };
}
