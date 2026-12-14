import { useCallback, useEffect, useRef } from 'react';

// Surfaces within ~20 deg of true horizontal (cos(20 deg) ~= 0.94)
export const MIN_HORIZONTAL_NORMAL_Y = 0.94;

/**
 * Extracts a flat-surface pose from an XRFrame into an existing target object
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
    hitResult: null,
  };

  if (!xrFrame || !hitTestSource || !referenceSpace) {
    out.valid = false;
    out.hitResult = null;
    return out;
  }

  let results;
  try {
    results = xrFrame.getHitTestResults(hitTestSource);
  } catch {
    out.valid = false;
    out.hitResult = null;
    return out;
  }

  if (!results || results.length === 0) {
    out.valid = false;
    out.hitResult = null;
    return out;
  }

  const hitResult = results[0];
  const pose = hitResult.getPose(referenceSpace);
  if (!pose?.transform) {
    out.valid = false;
    out.hitResult = null;
    return out;
  }

  const { position, orientation } = pose.transform;
  // Filter strictly to flat horizontal surfaces (floors, tables, countertops) via local +Y normal
  // normalY = 1 - 2 * (qx^2 + qz^2) without allocating Vector3/Quaternion objects
  const normalY =
    1 - 2 * (orientation.x * orientation.x + orientation.z * orientation.z);
  if (normalY < MIN_HORIZONTAL_NORMAL_Y) {
    out.valid = false;
    out.hitResult = null;
    return out;
  }

  out.valid = true;
  out.hitResult = hitResult;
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
 * Creates a WebXR anchor from a hit-test result when supported, returning null safely otherwise.
 */
export async function createXRAnchorFromHit(hitResult, xrFrame = null, referenceSpace = null) {
  if (hitResult && typeof hitResult.createAnchor === 'function') {
    try {
      return await hitResult.createAnchor();
    } catch {
      // Fall through to frame-level anchor or unanchored fallback
    }
  }

  if (
    hitResult &&
    xrFrame &&
    referenceSpace &&
    typeof xrFrame.createAnchor === 'function'
  ) {
    try {
      const pose = hitResult.getPose(referenceSpace);
      if (pose?.transform) {
        return await xrFrame.createAnchor(pose.transform, referenceSpace);
      }
    } catch {
      // Anchors unsupported or tracking lost during creation
    }
  }

  return null;
}

/**
 * Manages the WebXR XRHitTestSource and XRAnchor lifecycle for stable surface placement.
 */
export function useARHitTest() {
  const hitTestSourceRef = useRef(null);
  const referenceSpaceRef = useRef(null);
  const anchorRef = useRef(null);
  const anchorSeqRef = useRef(0);
  const hitPoseRef = useRef({
    valid: false,
    position: [0, 0, 0],
    orientation: [0, 0, 0, 1],
    hitResult: null,
  });

  const clearAnchor = useCallback(() => {
    anchorSeqRef.current += 1;
    if (anchorRef.current) {
      try {
        anchorRef.current.delete?.();
      } catch {
        // Ignore if session already ended
      }
      anchorRef.current = null;
    }
  }, []);

  const cancelHitTest = useCallback(() => {
    clearAnchor();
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
    hitPoseRef.current.hitResult = null;
  }, [clearAnchor]);

  const initHitTest = useCallback(
    async (xrSession) => {
      cancelHitTest();
      if (!xrSession || typeof xrSession.requestHitTestSource !== 'function') {
        throw new Error('WebXR hit-test API is unavailable on this session.');
      }

      const viewerSpace = await xrSession.requestReferenceSpace('viewer');
      let targetSpace;
      try {
        targetSpace = await xrSession.requestReferenceSpace('local-floor');
      } catch {
        targetSpace = await xrSession.requestReferenceSpace('local');
      }
      const source = await xrSession.requestHitTestSource({ space: viewerSpace });

      hitTestSourceRef.current = source;
      referenceSpaceRef.current = targetSpace;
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

  const createAnchorAtCurrentHit = useCallback(
    async (xrFrame = null) => {
      const hitResult = hitPoseRef.current?.hitResult;
      if (!hitResult) return null;

      clearAnchor();
      const seq = anchorSeqRef.current;
      const anchor = await createXRAnchorFromHit(
        hitResult,
        xrFrame,
        referenceSpaceRef.current
      );
      if (!anchor) return null;

      if (seq !== anchorSeqRef.current) {
        try {
          anchor.delete?.();
        } catch {
          // Ignore stale anchor cleanup
        }
        return null;
      }

      anchorRef.current = anchor;
      return anchor;
    },
    [clearAnchor]
  );

  const getAnchorPosition = useCallback((xrFrame, out = [0, 0, 0]) => {
    const anchor = anchorRef.current;
    const refSpace = referenceSpaceRef.current;
    if (!anchor || !xrFrame || !refSpace) return null;
    try {
      const pose = xrFrame.getPose(anchor.anchorSpace, refSpace);
      if (!pose?.transform?.position) return null;
      out[0] = pose.transform.position.x;
      out[1] = pose.transform.position.y;
      out[2] = pose.transform.position.z;
      return out;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => cancelHitTest, [cancelHitTest]);

  return {
    hitPoseRef,
    initHitTest,
    updateHitTest,
    cancelHitTest,
    createAnchorAtCurrentHit,
    getAnchorPosition,
    clearAnchor,
  };
}
