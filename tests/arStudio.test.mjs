import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { serializeTreeForAR } from '../src/features/ar-studio/services/arTreeSerializer.js';
import {
  buildExportableARTreeGroup,
  disposeObject3DResources,
  exportCustomizedTreeToGLB,
  exportCustomizedTreeToUSDZ,
} from '../src/features/ar-studio/services/arExportService.js';
import { cloneTreeGroupSafely } from '../src/features/ar-studio/services/arAssetService.js';
import { detectARCapabilities } from '../src/features/ar-studio/services/arCapabilityDetection.js';

const personalState = {
  tree: {
    type: 'classic', styleId: 'classic-tree', color: '#123456', colorModified: true,
    trunkColor: '#4e3524', trunkColorModified: false, scale: 1, widthScale: 1,
    frostAmount: 0, branchDensity: 1, showTrunk: true, rotationY: 0,
  },
  ornaments: { items: [{ id: 'personal-orn', shape: 'bauble', position: [1, 2, 3] }], lights: { enabled: true, density: 0.5 } },
  topper: { type: 'star' },
  environment: { preset: 'winter-blue' },
  savedTrees: { activeSharedTreeId: 'shared-a', trees: [{ id: 'shared-a', shareId: 'share-a', decorations: [] }] },
};

test('personal AR uses personal Redux state even when a shared tree is active', () => {
  const result = serializeTreeForAR(personalState);
  assert.equal(result.source, 'personal');
  assert.equal(result.ornaments[0].id, 'personal-orn');
  assert.equal(result.lights.enabled, true);
  assert.equal(result.topper.type, 'star');
  assert.equal(result.environmentPreset, 'winter-blue');
});

test('shared AR uses canonical tree configuration and filters accessory records', () => {
  const shared = {
    id: 'shared-a', shareId: 'share-a', groupName: 'Family tree', themeId: 'classic-red',
    treeConfiguration: {
      type: 'classic', styleId: 'pine-frost-tree', color: '#345678', colorModified: true,
      trunkColor: '#987654', trunkColorModified: true, scale: 1.2, widthScale: 1.4,
      frostAmount: 0.4, branchDensity: 1, showTrunk: false, rotationY: 0.2,
    },
    decorations: [
      { id: 'a-ornament', decorationId: 'a-ornament', catalogId: 'bauble', shape: 'bauble', contributorId: 'uid-a', position: [0.4, 1.2, -0.2] },
      { id: 'b-gift', decorationId: 'b-gift', catalogId: 'gift', shape: 'gift', contributorId: 'uid-b', position: [-0.4, 0.4, 0.2] },
      { id: 'light-record', decorationId: 'light-record', catalogId: 'lights', decorationType: 'lights' },
      { id: 'topper-record', decorationId: 'topper-record', catalogId: 'topper', decorationType: 'topper' },
    ],
    lighting: { enabled: true, style: 'cool-white', density: 0.4, colors: ['#ffffff'] },
    topper: { type: 'snowflake', scale: 1.2 },
    wishDecorations: [{ id: 'wish-1', wishId: 'wish-1', senderId: 'uid-a' }],
  };
  const result = serializeTreeForAR({ ...personalState, savedTrees: { trees: [shared] } }, { sharedTreeId: 'share-a' });
  assert.equal(result.source, 'shared');
  assert.equal(result.tree.styleId, 'pine-frost-tree');
  assert.equal(result.tree.color, '#345678');
  assert.equal(result.tree.trunkColorModified, true);
  assert.equal(result.tree.scale, 1.2);
  assert.equal(result.tree.widthScale, 1.4);
  assert.equal(result.tree.showTrunk, false);
  assert.equal(result.ornaments.length, 3);
  assert.deepEqual(result.ornaments.map((item) => item.id).slice(0, 2), ['a-ornament', 'b-gift']);
  assert.equal(result.ornaments[2].isWishKeepsake, true);
  assert.equal(result.lights.enabled, true);
  assert.equal(result.topper.type, 'snowflake');
});

function makeBaseTree() {
  const group = new THREE.Group();
  const foliage = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.5, 8), new THREE.MeshStandardMaterial({ color: '#176B38' }));
  foliage.name = 'Foliage';
  foliage.position.y = 1.4;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.6, 8), new THREE.MeshStandardMaterial({ color: '#4e3524' }));
  trunk.name = 'Trunk';
  trunk.position.y = 0.3;
  group.add(foliage, trunk);
  return group;
}

function exportConfig(overrides = {}) {
  return {
    targetHeightMeters: 1.8,
    tree: { type: 'classic', styleId: 'classic-tree', color: '#176B38', colorModified: false, trunkColor: '#4e3524', trunkColorModified: false, scale: 1, widthScale: 1.5, frostAmount: 0, showTrunk: true, rotationY: 0 },
    ornaments: [{ id: 'wish', shape: 'bauble', color: '#E7C35B', isWishKeepsake: true, scale: 0.135, position: [0.2, 1, -0.1], rotation: [0, 0, 0] }],
    lights: { enabled: true, density: 0.25, brightness: 1, colors: ['#fff2cc'] },
    topper: { type: 'star', scale: 1, color: '#FACC15' },
    ...overrides,
  };
}

test('export scene contains width-scaled decorations, keepsake ring, emissive bulbs and topper', () => {
  const group = buildExportableARTreeGroup(makeBaseTree(), exportConfig());
  try {
    const byName = new Map();
    group.traverse((node) => {
      if (node.name) byName.set(node.name, node);
    });
    assert.ok(byName.has('Ornaments_AR'));
    assert.ok(byName.has('FairyLights_AR'));
    assert.ok(byName.has('Topper_AR'));
    const ornamentGroup = byName.get('Ornaments_AR');
    assert.equal(ornamentGroup.children[0].position.x, 0.2 * (1.8 / 4.4) * 1.5);
    assert.ok(ornamentGroup.children[0].children.some((child) => child.geometry.type === 'TorusGeometry'));
    const bulbs = byName.get('FairyLights_AR').children;
    assert.equal(bulbs.length, 18);
    assert.ok(bulbs.every((bulb) => bulb.geometry.parameters.radius === 0.02 && bulb.material.emissiveIntensity > 0));
    assert.ok(bulbs.some((bulb) => bulb.position.length() > 0.06));
  } finally {
    disposeObject3DResources(group);
  }
});

test('AR clone owns independent geometry, material and texture resources', () => {
  const source = new THREE.Group();
  const texture = new THREE.Texture();
  const material = new THREE.MeshStandardMaterial({ map: texture });
  const geometry = new THREE.BoxGeometry();
  let sourceGeometryDisposals = 0;
  let sourceMaterialDisposals = 0;
  let sourceTextureDisposals = 0;
  geometry.dispose = () => { sourceGeometryDisposals += 1; };
  material.dispose = () => { sourceMaterialDisposals += 1; };
  texture.dispose = () => { sourceTextureDisposals += 1; };
  source.add(new THREE.Mesh(geometry, material));
  const cloned = cloneTreeGroupSafely(source);
  try {
    const copy = cloned.children[0];
    assert.notEqual(copy.geometry, geometry);
    assert.notEqual(copy.material, material);
    assert.notEqual(copy.material.map, texture);
    assert.equal(copy.material.map.image, texture.image);
  } finally {
    disposeObject3DResources(cloned);
  }
  assert.equal(sourceGeometryDisposals, 0);
  assert.equal(sourceMaterialDisposals, 0);
  assert.equal(sourceTextureDisposals, 0);
  assert.equal(material.map, texture);
});

test('iOS Quick Look requires the browser to advertise rel=ar support', async () => {
  const makeDoc = (supports) => ({ createElement: () => ({ relList: { supports: (value) => value === 'ar' && supports } }) });
  const ios = { userAgent: 'iPhone', platform: 'iPhone', maxTouchPoints: 1 };
  const unsupported = await detectARCapabilities({ navigatorObj: ios, documentObj: makeDoc(false) });
  const supported = await detectARCapabilities({ navigatorObj: ios, documentObj: makeDoc(true) });
  assert.equal(unsupported.iosQuickLookSupported, false);
  assert.equal(unsupported.recommendedMode, 'unsupported');
  assert.equal(supported.iosQuickLookSupported, true);
  assert.equal(supported.recommendedMode, 'quick_look');
});

test('GLB and USDZ exporters produce valid artifacts in this runtime where supported', async (t) => {
  const gltfFileReader = globalThis.FileReader;
  if (!globalThis.FileReader) {
    globalThis.FileReader = class {
      async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
      async readAsDataURL(blob) { const bytes = Buffer.from(await blob.arrayBuffer()); this.result = `data:${blob.type};base64,${bytes.toString('base64')}`; this.onloadend?.(); }
    };
  }
  const group = buildExportableARTreeGroup(makeBaseTree(), exportConfig());
  try {
    const glb = await exportCustomizedTreeToGLB(group);
    assert.equal(glb.format, 'glb');
    assert.equal(String.fromCharCode(...new Uint8Array(glb.buffer, 0, 4)), 'glTF');
    assert.ok(glb.stats.meshCount > 20);
    const usdz = await exportCustomizedTreeToUSDZ(group);
    assert.equal(usdz.format, 'usdz');
    assert.equal(String.fromCharCode(usdz.bytes[0], usdz.bytes[1]), 'PK');
    assert.ok(usdz.stats.meshCount > 20);
  } finally {
    disposeObject3DResources(group);
    if (gltfFileReader === undefined) delete globalThis.FileReader;
    else globalThis.FileReader = gltfFileReader;
  }
});
