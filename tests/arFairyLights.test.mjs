import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  buildExportableFairyLights,
  exportCustomizedTreeToUSDZ,
} from '../src/features/ar-studio/services/arExportService.js';

function getUniqueBulbMaterials(group) {
  const seen = new Set();
  const materials = [];
  group.traverse((obj) => {
    if (obj.isMesh && obj.material && !seen.has(obj.material)) {
      seen.add(obj.material);
      materials.push(obj.material);
    }
  });
  return materials;
}

test('buildExportableFairyLights preserves distinct hues in SDR range for all palettes', () => {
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

    assert.equal(group.children.length, 54, `${tc.name} bulb count`);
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

      // Emissive stays in SDR (<= 1.0) even at default or max brightness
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

test('exportCustomizedTreeToUSDZ succeeds with calibrated fairy-light materials and keeps 0.78 scale valid', async () => {
  const root = new THREE.Group();
  const lightsGroup = buildExportableFairyLights(
    { enabled: true, colors: ['#EF4444', '#22C55E', '#3B82F6'], brightness: 1.2, density: 0.5 },
    1.8,
    1.0
  );
  // Shift lights down slightly so bounding box sits at y >= 0 for validateExportedGroup
  lightsGroup.position.y = -0.3;
  root.add(lightsGroup);

  const box = new THREE.Box3().setFromObject(root);
  root.position.y -= box.min.y;

  const result = await exportCustomizedTreeToUSDZ(root, { rootScale: 0.78 });
  assert.equal(result.format, 'usdz');
  assert.equal(result.mimeType, 'model/vnd.usdz+zip');
  assert.ok(result.byteLength > 100);
});
