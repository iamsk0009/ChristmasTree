import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { serializeTreeForAR } from '../src/features/ar-studio/services/arTreeSerializer.js';
import {
  buildExportableARTreeGroup,
  disposeObject3DResources,
  exportCustomizedTreeToGLB,
  exportCustomizedTreeToUSDZ,
  validateExportedGroup,
} from '../src/features/ar-studio/services/arExportService.js';
import { cloneTreeGroupSafely } from '../src/features/ar-studio/services/arAssetService.js';
import { detectARCapabilities } from '../src/features/ar-studio/services/arCapabilityDetection.js';
import { IOS_AR_SCALE_FACTOR } from '../src/features/ar-studio/constants/arConstants.js';
import { launchIOSQuickLook } from '../src/features/ar-studio/services/IOSQuickLook.js';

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

function readStoredUSDZEntries(bytes) {
  const entries = new Map();
  let offset = 0;
  while (offset + 30 <= bytes.length && bytes.readUInt32LE(offset) === 0x04034b50) {
    const compressionMethod = bytes.readUInt16LE(offset + 8);
    const compressedSize = bytes.readUInt32LE(offset + 18);
    const fileNameLength = bytes.readUInt16LE(offset + 26);
    const extraLength = bytes.readUInt16LE(offset + 28);
    const fileNameStart = offset + 30;
    const dataStart = fileNameStart + fileNameLength + extraLength;
    const name = bytes.toString('utf8', fileNameStart, fileNameStart + fileNameLength);
    if (compressionMethod !== 0) {
      throw new Error(`USDZ entry ${name} is compressed; expected stored data.`);
    }
    entries.set(name, bytes.toString('utf8', dataStart, dataStart + compressedSize));
    offset = dataStart + compressedSize;
  }
  return entries;
}

function measureUSDAEntries(entries) {
  const bounds = {
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
  };
  let pointCount = 0;
  for (const [name, source] of entries) {
    if (!name.startsWith('geometries/') || !name.endsWith('.usda')) continue;
    const pointArrays = source.matchAll(/point3f\[\] points = \[([\s\S]*?)\]/g);
    for (const pointArray of pointArrays) {
      const values = pointArray[1].match(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) || [];
      assert.equal(values.length % 3, 0, `Invalid point array in ${name}`);
      for (let i = 0; i < values.length; i += 3) {
        for (let axis = 0; axis < 3; axis += 1) {
          const value = Number(values[i + axis]);
          bounds.min[axis] = Math.min(bounds.min[axis], value);
          bounds.max[axis] = Math.max(bounds.max[axis], value);
        }
        pointCount += 1;
      }
    }
  }
  return { bounds, pointCount };
}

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

test('iOS USDZ scaling covers default, Personal, and Shared exports without changing Android groups', async () => {
  const defaultPersonalState = {
    ...personalState,
    ornaments: { items: [], lights: { enabled: false } },
    topper: { type: 'none' },
    tree: {
      ...personalState.tree,
      color: '#176B38',
      colorModified: false,
      trunkColor: '#4e3524',
      trunkColorModified: false,
      frostAmount: 0,
      scale: 1,
      widthScale: 1,
    },
  };
  const defaultPersonal = serializeTreeForAR(defaultPersonalState);
  const personal = serializeTreeForAR({
    ...personalState,
    savedTrees: { trees: [] },
  });
  assert.equal(defaultPersonal.hasCustomizations, false);
  const shared = serializeTreeForAR(
    {
      ...personalState,
      savedTrees: {
        trees: [{
          id: 'shared-ios',
          shareId: 'shared-ios-link',
          treeConfiguration: { type: 'classic', styleId: 'classic-tree', color: '#176B38', scale: 1, widthScale: 1, frostAmount: 0, showTrunk: true },
          decorations: [{ id: 'shared-gift', catalogId: 'gift', shape: 'gift', position: [0.2, 0.4, 0] }],
          lighting: { enabled: true, density: 0.3, colors: ['#fff2cc'] },
          topper: { type: 'star' },
          wishDecorations: [{ id: 'wish-ios', wishId: 'wish-ios' }],
        }],
      },
    },
    { sharedTreeId: 'shared-ios-link' }
  );

  for (const config of [defaultPersonal, personal, shared]) {
    const group = buildExportableARTreeGroup(makeBaseTree(), config);
    try {
      const androidGroupScale = group.scale.toArray();
      const previousSize = validateExportedGroup(group);
      const groupNames = new Set();
      group.traverse((node) => {
        if (node.name) groupNames.add(node.name);
      });
      if (config.ornaments.length > 0) assert.ok(groupNames.has('Ornaments_AR'));
      if (config.lights.enabled) assert.ok(groupNames.has('FairyLights_AR'));
      if (config.topper.type !== 'none') assert.ok(groupNames.has('Topper_AR'));
      const previousUSDZ = await exportCustomizedTreeToUSDZ(group);
      const exported = await exportCustomizedTreeToUSDZ(group, {
        rootScale: IOS_AR_SCALE_FACTOR,
      });
      assert.ok(Math.abs(previousUSDZ.stats.heightMeters - previousSize.heightMeters) < 0.001);
      assert.ok(Math.abs(exported.stats.heightMeters / previousSize.heightMeters - IOS_AR_SCALE_FACTOR) < 0.005);
      assert.ok(Math.abs(exported.stats.minY) < 0.001);
      assert.deepEqual(group.scale.toArray(), androidGroupScale);
    } finally {
      disposeObject3DResources(group);
    }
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

test('iOS Chrome is not force-classified as Quick Look capable when rel=ar is unsupported', async () => {
  const iosChrome = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/128.0 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
    maxTouchPoints: 1,
  };
  const documentObj = {
    createElement: () => ({ relList: { supports: () => false } }),
  };
  const capabilities = await detectARCapabilities({ navigatorObj: iosChrome, documentObj });
  assert.equal(capabilities.platform, 'ios');
  assert.equal(capabilities.iosQuickLookSupported, false);
  assert.equal(capabilities.recommendedMode, 'unsupported');
});

test('Quick Look handoff creates the required rel=ar anchor with a USDZ URL and preview image', () => {
  const previousDocument = globalThis.document;
  const previousWindow = globalThis.window;
  const attributes = {};
  const children = [];
  const anchor = {
    style: {},
    setAttribute: (name, value) => { attributes[name] = value; },
    appendChild: (child) => children.push(child),
    click: () => {},
    remove: () => {},
  };
  globalThis.document = {
    createElement: (tag) => tag === 'a' ? anchor : { tagName: tag },
    body: { appendChild: () => {} },
  };
  globalThis.window = { setTimeout: () => 1 };
  try {
    const result = launchIOSQuickLook({
      usdzUrl: 'blob:https://example.test/tree',
      previewImageUrl: '/models/christmas-tree/christmas-tree-ar-preview.webp',
      capabilities: { isIOS: true },
    });
    assert.equal(attributes.rel, 'ar');
    assert.equal(attributes.href, 'blob:https://example.test/tree');
    assert.equal(attributes.download, 'christmas-tree.usdz');
    assert.equal(children.length, 1);
    assert.equal(children[0].tagName, 'img');
    assert.equal(result.usdzUrl, attributes.href);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

test('base GLB and USDZ encode a 1.8m model before the iOS-specific scale', async () => {
  const glbBytes = await readFile('public/models/christmas-tree/christmas-tree-ar.glb');
  const glbBuffer = glbBytes.buffer.slice(
    glbBytes.byteOffset,
    glbBytes.byteOffset + glbBytes.byteLength
  );
  const gltf = await new Promise((resolve, reject) =>
    new GLTFLoader().parse(glbBuffer, '', resolve, reject)
  );
  gltf.scene.updateMatrixWorld(true);
  const glbBounds = new THREE.Box3().setFromObject(gltf.scene);
  const glbSize = new THREE.Vector3();
  glbBounds.getSize(glbSize);
  assert.ok(Math.abs(glbSize.y - 1.8) < 0.01);

  const usdzBytes = await readFile('public/models/christmas-tree/christmas-tree-ar.usdz');
  assert.equal(String.fromCharCode(usdzBytes[0], usdzBytes[1]), 'PK');
  const entries = readStoredUSDZEntries(usdzBytes);
  assert.match(entries.get('model.usda'), /metersPerUnit = 1/);
  const { bounds, pointCount } = measureUSDAEntries(entries);
  assert.ok(pointCount > 0);
  assert.ok(Math.abs(bounds.max[1] - bounds.min[1] - 1.8) < 0.01);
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
    const previousGroupScale = group.scale.toArray();
    const usdz = await exportCustomizedTreeToUSDZ(group, {
      rootScale: IOS_AR_SCALE_FACTOR,
    });
    assert.equal(usdz.format, 'usdz');
    assert.equal(String.fromCharCode(usdz.bytes[0], usdz.bytes[1]), 'PK');
    assert.ok(usdz.stats.meshCount > 20);
    assert.ok(
      Math.abs(usdz.stats.heightMeters / glb.stats.heightMeters - IOS_AR_SCALE_FACTOR) < 0.005
    );
    assert.ok(Math.abs(usdz.stats.minY) < 0.001);
    assert.deepEqual(group.scale.toArray(), previousGroupScale);
    const exportedUSDZEntries = readStoredUSDZEntries(Buffer.from(usdz.bytes));
    assert.match(exportedUSDZEntries.get('model.usda'), /0\.78/);
  } finally {
    disposeObject3DResources(group);
    if (gltfFileReader === undefined) delete globalThis.FileReader;
    else globalThis.FileReader = gltfFileReader;
  }
});
