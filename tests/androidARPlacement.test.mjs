import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MIN_HORIZONTAL_NORMAL_Y,
  createXRAnchorFromHit,
  extractXRHitTestPose,
} from '../src/features/ar-studio/hooks/useARHitTest.js';
import { computeHorizontalDragPosition } from '../src/features/ar-studio/hooks/useARPlacement.js';

function quatFromXRotation(rad) {
  return {
    x: Math.sin(rad / 2),
    y: 0,
    z: 0,
    w: Math.cos(rad / 2),
  };
}

test('extractXRHitTestPose accepts flat horizontal surfaces and rejects tilted surfaces', () => {
  const refSpace = {};
  const hitTestSource = {};

  const flatResult = {
    getPose: () => ({
      transform: {
        position: { x: 0.25, y: -0.8, z: -1.6 },
        orientation: quatFromXRotation(0.05), // ~2.9 deg tilt -> normalY > 0.99
      },
    }),
  };

  const flatOut = extractXRHitTestPose(
    { getHitTestResults: () => [flatResult] },
    hitTestSource,
    refSpace
  );
  assert.equal(MIN_HORIZONTAL_NORMAL_Y, 0.94);
  assert.equal(flatOut.valid, true);
  assert.equal(flatOut.hitResult, flatResult);
  assert.deepEqual(flatOut.position, [0.25, -0.8, -1.6]);

  // 35 degree slope -> cos(35 deg) ~= 0.819 < 0.94 -> rejected
  const tiltedResult = {
    getPose: () => ({
      transform: {
        position: { x: 0, y: 0, z: -1.5 },
        orientation: quatFromXRotation((35 * Math.PI) / 180),
      },
    }),
  };

  const tiltedOut = extractXRHitTestPose(
    { getHitTestResults: () => [tiltedResult] },
    hitTestSource,
    refSpace,
    flatOut
  );
  assert.equal(tiltedOut.valid, false);
  assert.equal(tiltedOut.hitResult, null);
});

test('createXRAnchorFromHit uses hitResult.createAnchor, falls back to xrFrame, and handles unsupported anchors safely', async () => {
  const fakeAnchor = { anchorSpace: {} };
  const hitWithAnchor = {
    createAnchor: async () => fakeAnchor,
  };
  assert.equal(await createXRAnchorFromHit(hitWithAnchor), fakeAnchor);

  const frameAnchor = { anchorSpace: {} };
  const hitWithoutAnchor = {
    getPose: () => ({ transform: { position: { x: 0, y: 0, z: -1 } } }),
  };
  const xrFrame = {
    createAnchor: async () => frameAnchor,
  };
  assert.equal(await createXRAnchorFromHit(hitWithoutAnchor, xrFrame, {}), frameAnchor);

  // Failing / unsupported anchor creation returns null instead of throwing
  const failingHit = {
    createAnchor: async () => {
      throw new Error('Anchors not supported');
    },
  };
  assert.equal(await createXRAnchorFromHit(failingHit, null, null), null);
  assert.equal(await createXRAnchorFromHit(null, null, null), null);
});

test('computeHorizontalDragPosition locks Y and projects drag onto camera-relative XZ plane', () => {
  // Facing -Z: dx > 0 moves +X, upward drag (dy < 0) moves -Z, Y stays -0.85
  const posFacingNegZ = computeHorizontalDragPosition({
    startPosition: [1, -0.85, -2],
    dx: 100,
    dy: -50,
    cameraForwardXZ: [0, -1],
    sensitivity: 0.004,
  });
  assert.ok(Math.abs(posFacingNegZ[0] - 1.4) < 1e-6);
  assert.equal(posFacingNegZ[1], -0.85);
  assert.ok(Math.abs(posFacingNegZ[2] - -2.2) < 1e-6);

  // Facing +X: dx > 0 moves +Z, upward drag (dy < 0) moves +X, Y stays -0.85
  const posFacingPosX = computeHorizontalDragPosition({
    startPosition: [0, -0.85, 0],
    dx: 100,
    dy: -50,
    cameraForwardXZ: [1, 0],
    sensitivity: 0.004,
  });
  assert.ok(Math.abs(posFacingPosX[0] - 0.2) < 1e-6);
  assert.equal(posFacingPosX[1], -0.85);
  assert.ok(Math.abs(posFacingPosX[2] - 0.4) < 1e-6);
});
