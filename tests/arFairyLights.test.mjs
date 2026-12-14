import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  buildExportableFairyLights,
  exportCustomizedTreeToUSDZ,
} from '../src/features/ar-studio/services/arExportService.js';

function getBulbMeshes(group) {
  return group.children.filter((obj) => obj.isMesh && obj.name.startsWith('FairyBulb_'));
}

function getUniqueBulbMaterials(group) {
  const seen = new Set();
  const materials = [];
  for (const bulb of getBulbMeshes(group)) {
    if (bulb.material && !seen.has(bulb.material)) {
      seen.add(bulb.material);
      materials.push(bulb.material);
    }
  }
  return materials;
}

function createMockFoliageTree(heightMeters = 1.8, bottomRadius = 0.62) {
  const treeGroup = new THREE.Group();
  const coneGeo = new THREE.ConeGeometry(bottomRadius, heightMeters * 0.85, 24, 16);
  coneGeo.translate(0, heightMeters * 0.55, 0);
  const foliage = new THREE.Mesh(
    coneGeo,
    new THREE.MeshStandardMaterial({ color: '#176B38' })
  );
  foliage.name = 'Foliage_Test';
  treeGroup.add(foliage);
  return treeGroup;
}

test('buildExportableFairyLights preserves distinct hues in SDR range for all palettes and custom color', () => {
  const cases = [
    { name: 'warm-white', colors: ['#FFF3D6'], check: (c) => c.r > c.b && c.g > c.b },
    { name: 'red', colors: ['#EF4444'], check: (c) => c.r > c.g * 3 && c.r > c.b * 3 },
    { name: 'blue', colors: ['#3B82F6'], check: (c) => c.b > c.r * 3 && c.b > c.g * 2 },
    { name: 'green', colors: ['#22C55E'], check: (c) => c.g > c.r * 3 && c.g > c.b * 2 },
    {
      name: 'multicolor',
      colors: ['#EF4444', '#FACC15', '#3B82F6', '#22C55E', '#EC4899'],
      check: null,
    },
    { name: 'custom-purple', colors: ['#A855F7'], check: (c) => c.r > c.g && c.b > c.g },
  ];

  for (const tc of cases) {
    const group = buildExportableFairyLights(
      { enabled: true, colors: tc.colors, brightness: 1.0, density: 0.75 },
      1.8,
      1.0
    );

    const bulbs = getBulbMeshes(group);
    assert.equal(bulbs.length, 97, `${tc.name} default-density bulb count`);

    for (const bulb of bulbs) {
      assert.equal(bulb.rotation.order, 'YXZ');
      assert.equal(bulb.children.length, 2, 'Each bulb should have a socket cap and subtle glow');
      const socket = bulb.children.find((c) => c.name.startsWith('FairySocket_'));
      const glow = bulb.children.find((c) => c.name.startsWith('FairyGlow_'));
      assert.ok(socket, 'Socket mesh present');
      assert.ok(glow, 'Glow mesh present');
      assert.equal(socket.material.color.getHexString(), '16402b');
      assert.equal(glow.material.transparent, true);
      assert.equal(glow.material.depthWrite, false);
      assert.equal(glow.material.toneMapped, false);
      assert.ok(glow.material.opacity >= 0.14 && glow.material.opacity <= 0.26);
      assert.equal(glow.material.color.getHex(), 0x000000);
      assert.ok(
        glow.material.emissive.r <= 1.0 &&
          glow.material.emissive.g <= 1.0 &&
          glow.material.emissive.b <= 1.0
      );
    }

    const mats = getUniqueBulbMaterials(group);
    assert.equal(mats.length, tc.colors.length, `${tc.name} unique material count`);

    for (const mat of mats) {
      assert.equal(mat.isMeshStandardMaterial, true);
      assert.equal(mat.toneMapped, false);
      assert.equal(mat.emissiveIntensity, 1.0);
      assert.equal(mat.metalness, 0.0);
      assert.ok(mat.roughness >= 0.8);

      // Diffuse stays minimal (<= 5% of base color) so IBL/AR lights do not wash out bulbs
      assert.ok(mat.color.r <= 0.06 && mat.color.g <= 0.06 && mat.color.b <= 0.06);

      // Emissive stays in SDR (<= 1.0)
      assert.ok(
        mat.emissive.r <= 1.0 && mat.emissive.g <= 1.0 && mat.emissive.b <= 1.0,
        `${tc.name} emissive must remain <= 1.0`
      );
      assert.ok(
        mat.emissive.r > 0 || mat.emissive.g > 0 || mat.emissive.b > 0,
        `${tc.name} emissive must be non-zero`
      );

      if (tc.check) {
        assert.equal(tc.check(mat.emissive), true, `${tc.name} hue preserved`);
      }
    }
  }
});

test('spiral positions follow foliage profile, taper upward, and keep balanced spacing', () => {
  const heightMeters = 1.8;
  const mockTree = createMockFoliageTree(heightMeters, 0.62);
  const group = buildExportableFairyLights(
    { enabled: true, colors: ['#EF4444', '#22C55E'], brightness: 1.0, density: 0.75 },
    heightMeters,
    1.0,
    mockTree
  );

  const bulbs = getBulbMeshes(group);
  assert.equal(bulbs.length, 97);

  // 1. Starts near lower branches and spirals upward continuously
  assert.ok(bulbs[0].position.y < heightMeters * 0.22);
  assert.ok(bulbs[bulbs.length - 1].position.y > heightMeters * 0.85);
  for (let i = 1; i < bulbs.length; i += 1) {
    assert.ok(
      bulbs[i].position.y >= bulbs[i - 1].position.y - 0.015,
      'Spiral Y should progress upward smoothly'
    );
  }

  // 2. Radius decreases toward the top and stays within foliage bounds
  const bottomAvgR =
    bulbs
      .slice(0, 10)
      .reduce((sum, b) => sum + Math.hypot(b.position.x, b.position.z), 0) / 10;
  const topAvgR =
    bulbs
      .slice(-10)
      .reduce((sum, b) => sum + Math.hypot(b.position.x, b.position.z), 0) / 10;
  assert.ok(bottomAvgR > topAvgR * 2.5, 'Bottom spiral radius must be much wider than top');
  assert.ok(bottomAvgR <= 0.62, 'Bulbs must not float outside foliage radius');

  // 3. Balanced 3D spacing along the continuous spiral
  const stepDistances = [];
  for (let i = 1; i < bulbs.length; i += 1) {
    stepDistances.push(bulbs[i].position.distanceTo(bulbs[i - 1].position));
  }
  const avgDist = stepDistances.reduce((a, b) => a + b, 0) / stepDistances.length;
  const maxDist = Math.max(...stepDistances);
  const minDist = Math.min(...stepDistances);
  assert.ok(minDist > avgDist * 0.45, 'No excessive clustering along spiral');
  assert.ok(maxDist < avgDist * 1.8, 'No large gaps along spiral');
});

test('different light densities produce proportional coverage and identical positions across exports', () => {
  const low = buildExportableFairyLights(
    { enabled: true, colors: ['#FFF3D6'], brightness: 1.0, density: 0.25 },
    1.8,
    1.0
  );
  const mid = buildExportableFairyLights(
    { enabled: true, colors: ['#FFF3D6'], brightness: 1.0, density: 0.5 },
    1.8,
    1.0
  );
  const high = buildExportableFairyLights(
    { enabled: true, colors: ['#FFF3D6'], brightness: 1.0, density: 1.0 },
    1.8,
    1.0
  );
  const highRepeat = buildExportableFairyLights(
    { enabled: true, colors: ['#FFF3D6'], brightness: 1.0, density: 1.0 },
    1.8,
    1.0
  );

  const lowCount = getBulbMeshes(low).length;
  const midCount = getBulbMeshes(mid).length;
  const highCount = getBulbMeshes(high).length;

  assert.ok(lowCount < midCount && midCount < highCount);
  assert.equal(highCount, 120);

  // Deterministic across Android WebXR and iOS USDZ exports
  const aBulbs = getBulbMeshes(high);
  const bBulbs = getBulbMeshes(highRepeat);
  for (let i = 0; i < aBulbs.length; i += 1) {
    assert.deepEqual(aBulbs[i].position.toArray(), bBulbs[i].position.toArray());
  }
});

test('buildExportableFairyLights caps emissive at <= 1.0 even at maximum brightness (2.0)', () => {
  const group = buildExportableFairyLights(
    { enabled: true, colors: ['#EF4444', '#3B82F6'], brightness: 2.0, density: 0.5 },
    1.8,
    1.0
  );

  const mats = getUniqueBulbMaterials(group);
  assert.equal(mats.length, 2);
  for (const mat of mats) {
    assert.equal(mat.emissiveIntensity, 1.0);
    assert.ok(mat.emissive.r <= 1.0 && mat.emissive.g <= 1.0 && mat.emissive.b <= 1.0);
  }
});

test('exportCustomizedTreeToUSDZ succeeds with LED bulb + socket geometry at 0.78 iOS scale', async () => {
  const root = new THREE.Group();
  const lightsGroup = buildExportableFairyLights(
    { enabled: true, colors: ['#EF4444', '#22C55E', '#3B82F6'], brightness: 1.2, density: 0.75 },
    1.8,
    1.0
  );
  root.add(lightsGroup);

  const box = new THREE.Box3().setFromObject(root);
  root.position.y -= box.min.y;

  const result = await exportCustomizedTreeToUSDZ(root, { rootScale: 0.78 });
  assert.equal(result.format, 'usdz');
  assert.equal(result.mimeType, 'model/vnd.usdz+zip');
  assert.ok(result.byteLength > 100);
});
