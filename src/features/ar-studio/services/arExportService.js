import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { USDZExporter } from 'three/examples/jsm/exporters/USDZExporter.js';
import {
  createBellGeometry,
  createCandyCaneGeometry,
  createCandyCaneStripeTexture,
  createCrescentGeometry,
  createHeartGeometry,
  createStarGeometry,
} from '../../../components/canvas/ornamentGeometries.js';
import {
  AR_ERROR_CODES,
  AR_EXPORT_MAX_BYTES,
  AR_EXPORT_MAX_TRIANGLES,
} from '../constants/arConstants.js';
import { createARError, normalizeARError } from '../utils/arErrors.js';
import {
  alignGroupToFloor,
  arScaleFactorFromHeight,
  creatorUnitsToARMeters,
} from '../utils/arScale.js';
import { cloneTreeGroupSafely } from './arAssetService.js';

function disposeObject3DResources(root) {
  if (!root) return;
  const disposedGeos = new Set();
  const disposedMats = new Set();
  const disposedTex = new Set();

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.geometry && !disposedGeos.has(obj.geometry)) {
      obj.geometry.dispose?.();
      disposedGeos.add(obj.geometry);
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m || disposedMats.has(m)) return;
      Object.values(m).forEach((value) => {
        if (value?.isTexture && !disposedTex.has(value)) {
          value.dispose?.();
          disposedTex.add(value);
        }
      });
      m.dispose?.();
      disposedMats.add(m);
    });
  });
}

function buildOrnamentSubMesh(item, shared, metersPerUnit, widthScale) {
  const group = new THREE.Group();
  const s = (item.scale || 0.16) * metersPerUnit;
  const invW = 1 / Math.max(widthScale, 0.5);

  group.position.set(
    item.position[0] * metersPerUnit * widthScale,
    item.position[1] * metersPerUnit,
    item.position[2] * metersPerUnit * widthScale
  );
  group.rotation.set(item.rotation[0], item.rotation[1], item.rotation[2]);
  group.scale.set(s * invW, s, s * invW);

  const baseMat = new THREE.MeshStandardMaterial({
    color: item.color || '#D92626',
    metalness: item.metalness ?? 0.45,
    roughness: item.roughness ?? 0.25,
    side: THREE.FrontSide,
  });

  switch (item.shape) {
    case 'bell': {
      group.add(new THREE.Mesh(shared.bellGeo, baseMat));
      const clapper = new THREE.Mesh(shared.bellClapperGeo, shared.goldMat);
      clapper.position.set(0, -0.46, 0);
      group.add(clapper);
      break;
    }
    case 'star': {
      const starMat = baseMat.clone();
      starMat.emissive = new THREE.Color(item.color || '#FBBF24');
      starMat.emissiveIntensity = 0.25;
      baseMat.dispose();
      group.add(new THREE.Mesh(shared.starGeo, starMat));
      break;
    }
    case 'snowman': {
      const body = new THREE.Mesh(shared.snowmanBodyGeo, baseMat);
      body.position.set(0, -0.22, 0);
      const head = new THREE.Mesh(shared.snowmanHeadGeo, baseMat);
      head.position.set(0, 0.2, 0);
      const scarf = new THREE.Mesh(shared.snowmanScarfGeo, shared.crimsonMat);
      scarf.position.set(0, 0.03, 0);
      scarf.rotation.x = Math.PI / 2;
      group.add(body, head, scarf);
      break;
    }
    case 'candycane': {
      baseMat.dispose();
      group.add(new THREE.Mesh(shared.caneGeo, shared.caneMat));
      break;
    }
    case 'gift': {
      const box = new THREE.Mesh(shared.giftBoxGeo, baseMat);
      box.position.set(0, 0.4, 0);
      const rx = new THREE.Mesh(shared.giftRibbonXGeo, shared.goldMat);
      rx.position.set(0, 0.41, 0);
      const rz = new THREE.Mesh(shared.giftRibbonZGeo, shared.goldMat);
      rz.position.set(0, 0.41, 0);
      group.add(box, rx, rz);
      break;
    }
    case 'bow': {
      const l = new THREE.Mesh(shared.bowLoopGeo, baseMat);
      l.position.set(-0.25, 0.08, 0.02);
      l.rotation.set(0.16, 0.18, 0.34);
      const r = new THREE.Mesh(shared.bowLoopGeo, baseMat);
      r.position.set(0.25, 0.08, 0.02);
      r.rotation.set(0.16, -0.18, -0.34);
      const knot = new THREE.Mesh(shared.bowKnotGeo, baseMat);
      knot.position.set(0, 0.06, 0.04);
      group.add(l, r, knot);
      break;
    }
    case 'bauble':
    default: {
      group.add(new THREE.Mesh(shared.baubleGeo, baseMat));
      const cap = new THREE.Mesh(shared.baubleCapGeo, shared.goldMat);
      cap.position.set(0, 0.49, 0);
      group.add(cap);
      if (item.isWishKeepsake) {
        const ring = new THREE.Mesh(shared.wishKeepsakeRingGeo, shared.goldMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);
      }
      break;
    }
  }

  return group;
}

export function buildExportableFairyLights(lightsConfig, heightMeters, widthScale) {
  const group = new THREE.Group();
  group.name = 'FairyLights_AR';
  if (!lightsConfig?.enabled) return group;

  const bulbCount = Math.max(
    12,
    Math.min(72, Math.round(72 * (lightsConfig.density ?? 0.75)))
  );
  const bulbGeo = new THREE.SphereGeometry(0.02, 8, 8);
  const palette =
    Array.isArray(lightsConfig.colors) && lightsConfig.colors.length > 0
      ? lightsConfig.colors
      : ['#FFF3D6'];

  const matByColor = new Map();
  const minY = heightMeters * 0.18;
  const maxY = heightMeters * 0.92;
  const maxR = heightMeters * 0.355 * widthScale;

  // Keep bulb luminance in SDR (<= 1.0) with minimal diffuse reflection so
  // Android ACESFilmicToneMapping and iOS USDZ RealityKit preserve bulb hues.
  const brightnessFactor = THREE.MathUtils.clamp(
    0.45 + ((lightsConfig.brightness ?? 1) - 0.3) * (0.55 / 1.7),
    0.4,
    1.0
  );

  for (let i = 0; i < bulbCount; i += 1) {
    const t = i / Math.max(1, bulbCount - 1);
    const y = THREE.MathUtils.lerp(maxY, minY, Math.sqrt(t));
    const angle = t * Math.PI * 2 * 7.5;
    const r = Math.max(0.06, Math.pow(1 - (y - minY) / (maxY - minY), 0.9) * maxR);
    const hex = palette[i % palette.length];

    if (!matByColor.has(hex)) {
      const baseColor = new THREE.Color(hex);
      const diffuseColor = baseColor.clone().multiplyScalar(0.05);
      const emissiveColor = baseColor.clone().multiplyScalar(brightnessFactor);

      matByColor.set(
        hex,
        new THREE.MeshStandardMaterial({
          color: diffuseColor,
          emissive: emissiveColor,
          emissiveIntensity: 1.0,
          roughness: 0.85,
          metalness: 0.0,
          toneMapped: false,
        })
      );
    }

    const bulb = new THREE.Mesh(bulbGeo, matByColor.get(hex));
    bulb.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    group.add(bulb);
  }

  return group;
}

function buildExportableTopper(topperConfig, crownY) {
  if (!topperConfig || topperConfig.type === 'none') return null;

  const group = new THREE.Group();
  group.name = 'Topper_AR';
  const s = (topperConfig.scale || 1) * (1.8 / 4.4);
  group.position.set(0, crownY, 0);
  group.rotation.set(0, topperConfig.rotationY || 0, 0);
  group.scale.setScalar(s);

  const color = topperConfig.color || '#FACC15';
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.25 * (topperConfig.glowIntensity || 1),
    metalness: 0.8,
    roughness: 0.2,
    side: THREE.FrontSide,
  });

  let geo;
  if (topperConfig.type === 'snowflake') {
    geo = createStarGeometry(6, 0.145, 0.046, 0.028);
  } else if (topperConfig.type === 'heart') {
    geo = createHeartGeometry(0.125, 0.036);
  } else if (topperConfig.type === 'golden-bell') {
    geo = createBellGeometry();
  } else if (topperConfig.type === 'golden-moon') {
    geo = createCrescentGeometry(0.155, 0.044);
  } else {
    geo = createStarGeometry(5, 0.145, 0.058, 0.042);
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.088, 0);
  group.add(mesh);
  return group;
}

/**
 * Builds an export-compatible Three.js Group combining the base AR tree
 * with user customizations (PBR-baked frost, colors, trunk visibility,
 * ornaments, expanded emissive fairy lights, and topper).
 */
export function buildExportableARTreeGroup(baseGroup, serializedConfig) {
  if (!baseGroup || !serializedConfig?.tree) {
    throw createARError(
      AR_ERROR_CODES.INVALID_CONFIG,
      'Base AR scene and serialized configuration are required.'
    );
  }

  const root = new THREE.Group();
  root.name = 'ChristmasTree_Customized_AR';

  const treeClone = cloneTreeGroupSafely(baseGroup);
  const { tree, targetHeightMeters, ornaments, lights, topper } = serializedConfig;

  const baseScaleFactor = arScaleFactorFromHeight(targetHeightMeters);
  const treeScaleY = baseScaleFactor * (tree.scale || 1);
  const treeScaleXZ = treeScaleY * (tree.widthScale || 1);
  treeClone.scale.set(treeScaleXZ, treeScaleY, treeScaleXZ);

  // Convert custom frost shader & foliage/trunk colors into standard PBR properties
  const frost = THREE.MathUtils.clamp(tree.frostAmount ?? 0, 0, 1);
  const baseFoliageColor = new THREE.Color(tree.color || '#176B38');
  const snowTint = new THREE.Color('#E6F2FF');
  const bakedFoliageColor = baseFoliageColor.clone().lerp(snowTint, frost * 0.42);

  treeClone.traverse((obj) => {
    if (!obj.isMesh) return;
    const isTrunk = obj.name === 'Trunk' || obj.material?.name === 'Trunk_AR';
    if (isTrunk) {
      obj.visible = tree.showTrunk !== false;
      if (obj.material) {
        obj.material.side = THREE.FrontSide;
        if (tree.trunkColorModified && tree.trunkColor) {
          obj.material.color.set(tree.trunkColor);
        }
      }
    } else if (obj.material) {
      obj.material.side = THREE.FrontSide;
      if (tree.colorModified || frost > 0.01) {
        obj.material.color.copy(bakedFoliageColor);
      }
      obj.material.roughness = THREE.MathUtils.lerp(
        obj.material.roughness ?? 0.57,
        0.86,
        frost * 0.55
      );
    }
  });

  root.add(treeClone);

  const metersPerUnit = creatorUnitsToARMeters(1, targetHeightMeters) * (tree.scale || 1);
  const effectiveHeight = targetHeightMeters * (tree.scale || 1);

  if (Array.isArray(ornaments) && ornaments.length > 0) {
    const caneStripeMap = createCandyCaneStripeTexture();
    const shared = {
      baubleGeo: new THREE.SphereGeometry(0.48, 16, 16),
      baubleCapGeo: new THREE.CylinderGeometry(0.11, 0.135, 0.12, 10),
      wishKeepsakeRingGeo: new THREE.TorusGeometry(0.43, 0.035, 6, 20),
      bellGeo: createBellGeometry(),
      bellClapperGeo: new THREE.SphereGeometry(0.115, 10, 10),
      starGeo: createStarGeometry(5, 0.52, 0.23, 0.18),
      snowmanBodyGeo: new THREE.SphereGeometry(0.35, 14, 14),
      snowmanHeadGeo: new THREE.SphereGeometry(0.25, 14, 14),
      snowmanScarfGeo: new THREE.TorusGeometry(0.215, 0.048, 8, 16),
      caneGeo: createCandyCaneGeometry(),
      giftBoxGeo: new THREE.BoxGeometry(0.85, 0.8, 0.85),
      giftRibbonXGeo: new THREE.BoxGeometry(0.88, 0.82, 0.14),
      giftRibbonZGeo: new THREE.BoxGeometry(0.14, 0.82, 0.88),
      bowLoopGeo: new THREE.TorusGeometry(0.22, 0.08, 8, 16),
      bowKnotGeo: new THREE.SphereGeometry(0.125, 10, 10),
      goldMat: new THREE.MeshStandardMaterial({
        color: '#D6AD43',
        metalness: 0.85,
        roughness: 0.2,
      }),
      crimsonMat: new THREE.MeshStandardMaterial({
        color: '#DC2626',
        roughness: 0.48,
      }),
      caneMat: new THREE.MeshStandardMaterial({
        color: caneStripeMap ? '#FFFFFF' : '#EF4444',
        map: caneStripeMap || null,
        metalness: 0.12,
        roughness: 0.28,
      }),
    };

    const ornGroup = new THREE.Group();
    ornGroup.name = 'Ornaments_AR';
    ornaments.forEach((item) => {
      ornGroup.add(buildOrnamentSubMesh(item, shared, metersPerUnit, tree.widthScale || 1));
    });
    root.add(ornGroup);
  }

  if (lights?.enabled) {
    root.add(buildExportableFairyLights(lights, effectiveHeight, tree.widthScale || 1));
  }

  const topperGroup = buildExportableTopper(topper, effectiveHeight * 0.96);
  if (topperGroup) root.add(topperGroup);

  root.rotation.y = tree.rotationY || 0;
  alignGroupToFloor(root);

  return root;
}

/**
 * Validates geometry count, materials, scale, and Y=0 floor alignment prior to export.
 */
export function validateExportedGroup(group) {
  if (!group) {
    throw createARError(AR_ERROR_CODES.EXPORT_FAILED, 'Export group is null.');
  }

  let meshCount = 0;
  let totalTriangles = 0;
  let invalidMaterials = 0;

  group.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return;
    meshCount += 1;
    const geo = obj.geometry;
    if (geo?.index) totalTriangles += geo.index.count / 3;
    else if (geo?.attributes?.position) totalTriangles += geo.attributes.position.count / 3;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m || !m.isMaterial) invalidMaterials += 1;
    });
  });

  if (meshCount === 0 || totalTriangles === 0) {
    throw createARError(
      AR_ERROR_CODES.EXPORT_FAILED,
      'Exported AR tree contains no visible geometry.'
    );
  }
  if (totalTriangles > AR_EXPORT_MAX_TRIANGLES) {
    throw createARError(
      AR_ERROR_CODES.MEMORY_LIMIT,
      `Exported tree (${Math.round(totalTriangles)} triangles) exceeds safe mobile AR budget (${AR_EXPORT_MAX_TRIANGLES}).`
    );
  }
  if (invalidMaterials > 0) {
    throw createARError(
      AR_ERROR_CODES.EXPORT_FAILED,
      'Exported tree contains invalid material references.'
    );
  }

  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (Math.abs(box.min.y) > 0.05) {
    throw createARError(
      AR_ERROR_CODES.EXPORT_FAILED,
      `Exported tree is not floor-aligned (minY=${box.min.y.toFixed(3)}).`
    );
  }

  return {
    valid: true,
    meshCount,
    totalTriangles: Math.round(totalTriangles),
    heightMeters: Number(size.y.toFixed(3)),
    minY: Number(box.min.y.toFixed(4)),
  };
}

/**
 * Exports a customized AR group to binary GLB (ArrayBuffer + Blob) and validates output.
 */
export async function exportCustomizedTreeToGLB(exportGroup) {
  const stats = validateExportedGroup(exportGroup);
  try {
    const exporter = new GLTFExporter();
    const arrayBuffer = await new Promise((resolve, reject) => {
      exporter.parse(exportGroup, resolve, reject, { binary: true });
    });

    if (!(arrayBuffer instanceof ArrayBuffer) || arrayBuffer.byteLength < 12) {
      throw createARError(AR_ERROR_CODES.EXPORT_FAILED, 'GLTFExporter produced invalid output.');
    }
    if (arrayBuffer.byteLength > AR_EXPORT_MAX_BYTES) {
      throw createARError(
        AR_ERROR_CODES.MEMORY_LIMIT,
        `Exported GLB (${(arrayBuffer.byteLength / 1048576).toFixed(1)} MB) exceeds safe mobile size limit.`
      );
    }

    const magic = String.fromCharCode(...new Uint8Array(arrayBuffer, 0, 4));
    if (magic !== 'glTF') {
      throw createARError(AR_ERROR_CODES.EXPORT_FAILED, 'Exported GLB failed magic header check.');
    }

    return {
      format: 'glb',
      mimeType: 'model/gltf-binary',
      buffer: arrayBuffer,
      blob: new Blob([arrayBuffer], { type: 'model/gltf-binary' }),
      byteLength: arrayBuffer.byteLength,
      stats,
    };
  } catch (err) {
    throw normalizeARError(err, AR_ERROR_CODES.EXPORT_FAILED);
  }
}

/**
 * Exports a customized AR group to Apple USDZ (Uint8Array + Blob) and validates ZIP header.
 * rootScale adds one uniform wrapper transform without mutating the source group.
 */
export async function exportCustomizedTreeToUSDZ(
  exportGroup,
  { rootScale = 1 } = {}
) {
  if (!Number.isFinite(rootScale) || rootScale <= 0) {
    throw createARError(
      AR_ERROR_CODES.INVALID_CONFIG,
      'USDZ root scale must be a positive finite number.'
    );
  }

  let exportScene = exportGroup;
  if (rootScale !== 1) {
    const scaledRoot = new THREE.Group();
    scaledRoot.name = 'USDZ_Scaled_Root';
    scaledRoot.scale.setScalar(rootScale);
    scaledRoot.add(exportGroup.clone(true));
    exportScene = scaledRoot;
  }

  const stats = validateExportedGroup(exportScene);
  try {
    const exporter = new USDZExporter();
    const uint8 = await exporter.parseAsync(exportScene);

    if (!(uint8 instanceof Uint8Array) || uint8.byteLength < 32) {
      throw createARError(AR_ERROR_CODES.EXPORT_FAILED, 'USDZExporter produced invalid output.');
    }
    if (uint8.byteLength > AR_EXPORT_MAX_BYTES) {
      throw createARError(
        AR_ERROR_CODES.MEMORY_LIMIT,
        `Exported USDZ (${(uint8.byteLength / 1048576).toFixed(1)} MB) exceeds safe mobile size limit.`
      );
    }

    const zipMagic = String.fromCharCode(uint8[0], uint8[1]);
    if (zipMagic !== 'PK') {
      throw createARError(AR_ERROR_CODES.EXPORT_FAILED, 'Exported USDZ failed ZIP header check.');
    }

    return {
      format: 'usdz',
      mimeType: 'model/vnd.usdz+zip',
      bytes: uint8,
      blob: new Blob([uint8], { type: 'model/vnd.usdz+zip' }),
      byteLength: uint8.byteLength,
      stats,
    };
  } catch (err) {
    throw normalizeARError(err, AR_ERROR_CODES.EXPORT_FAILED);
  }
}

export { disposeObject3DResources };
