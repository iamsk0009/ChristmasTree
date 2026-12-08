import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'react-redux';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectColorModified,
  selectFrostAmount,
  selectShowTrunk,
  selectTreeColor,
  selectTreeRotation,
  selectTreeScale,
  selectTreeWidthScale,
  selectTrunkColor,
  selectTrunkColorModified,
} from '../../features/tree/treeSlice';
import {
  addOrnament,
  selectActiveCatalogId,
  selectOrnament,
  selectOrnamentItems,
  selectSelectedOrnamentId,
  updateOrnament,
} from '../../features/ornaments/ornamentSlice';
import {
  updateCloudSharedContribution,
  updateOwnContribution,
} from '../../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../services/firebase/firebase';
import { selectAllWishes } from '../../features/wishes/wishesSlice';
import { SIMULATED_CURRENT_USER } from '../../data/mockSharedTreesData';
import { selectActiveSection } from '../../features/configurator/configuratorSlice';
import { DECORATION_ITEMS } from '../../data/decorationCatalog';
import { computeSmartPlacement } from '../../utils/treePlacement';
import {
  getParticipantContribution,
  validatePersonalContribution,
  validateSharedContribution,
} from '../../utils/contributionRules';
import { getPublicSenderLabel } from '../../utils/wishHelpers';
import { useTreeAnimation } from '../../hooks/useTreeAnimation';
import { trackEvent } from '../../services/analytics';
import TreeTopper from './TreeTopper';
import TreeFairyLights from './TreeFairyLights';
import TreeOrnaments from './TreeOrnaments';

const MODEL_PATH = '/models/christmas-tree/tree.glb';
const DRACO_DECODER_PATH = '/draco/';
useGLTF.setDecoderPath(DRACO_DECODER_PATH);
useGLTF.preload(MODEL_PATH);
const TARGET_TREE_HEIGHT = 3.50;
const SNOW_CONTACT_Y = -0.001;
const AUTO_ROTATE_SPEED_RAD_PER_SEC = 0.15;
const TWO_PI = Math.PI * 2;
const DECORATE_SECTIONS = new Set(['decorate', 'gifts', 'ornaments']);
const _worldScale = new THREE.Vector3();
const _worldPosition = new THREE.Vector3();
const _tintTarget = new THREE.Color();
const _tintHsl = { h: 0, s: 0, l: 0 };

function isFoliageMaterial(mat) {
  const name = mat?.name || '';
  return name === 'Material.001' || /leaves|foliage|needle/i.test(name);
}

function isTrunkMaterial(mat) {
  const name = mat?.name || '';
  return (
    name === 'Material' ||
    name === 'Material.002' ||
    /trunk|stem|bark|wood|branch/i.test(name)
  );
}

function applyMaterialTint(mat, hexColor, originalColor, isModified) {
  if (!mat || !mat.color) return;
  if (!isModified) {
    if (originalColor) mat.color.copy(originalColor);
    return;
  }

  if (!mat.map) {
    mat.color.set(hexColor);
    return;
  }

  // Textured materials (e.g. tree.glb leaves/branches) multiply mat.color with
  // mat.map in Three.js. Normalize the tint multiplier so dark presets shift
  // hue without crushing textured foliage or bark to near-black.
  _tintTarget.set(hexColor);
  _tintTarget.getHSL(_tintHsl);
  const maxChannel = Math.max(_tintTarget.r, _tintTarget.g, _tintTarget.b, 0.001);
  const lumScale = THREE.MathUtils.clamp(0.58 + _tintHsl.l * 0.85, 0.58, 1.0);
  const nr = (_tintTarget.r / maxChannel) * lumScale;
  const ng = (_tintTarget.g / maxChannel) * lumScale;
  const nb = (_tintTarget.b / maxChannel) * lumScale;

  mat.color.setRGB(
    0.22 + 0.78 * nr,
    0.22 + 0.78 * ng,
    0.22 + 0.78 * nb
  );
}

function attachSnowFrostShader(material) {
  if (material.userData?.snowShaderAttached) return;
  material.userData.uFrost = { value: 0 };
  material.userData.snowShaderAttached = true;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFrost = material.userData.uFrost;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldNormalFrost;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vWorldNormalFrost = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFrost;
        varying vec3 vWorldNormalFrost;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float upFacing = smoothstep(0.05, 0.72, vWorldNormalFrost.y);
        float snowMask = clamp(upFacing * uFrost * 1.15, 0.0, 0.92);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.95, 1.0), snowMask);`
      );
  };
  material.customProgramCacheKey = () => 'christmas-tree-frost-v1';
}

function ChristmasTree({
  onLoaded,
  viewZoomScale = 1,
  sharedTree = null,
  selectedSharedDecorationId = null,
  onSelectSharedDecoration = null,
  onOrnamentSelected = null,
  onPlaceSharedDecoration = null,
  onPlacementRejected = null,
  onDraggingChange = null,
  onSelectWish = null,
  liveRotationRef = null,
  autoRotate = false,
  isDraggingTreeRef = null,
  autoRotateResumeAtRef = null,
  onRotationSettled = null,
  cameraAction = null,
  readOnly = false,
}) {
  const dispatch = useAppDispatch();
  const store = useStore();
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUserId =
    authUser?.id || (!isFirebaseConfigured ? SIMULATED_CURRENT_USER.id : null);
  const useCloudShared = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreviewSession
  );
  const outerGroupRef = useRef(null);
  const pivotRef = useRef(null);
  const treeAssemblyRef = useRef(null);
  const replacementBaseLocalMinYRef = useRef(null);
  const ornamentGroupRefs = useRef(new Map());
  const { scene } = useGLTF(MODEL_PATH);
  const [draggingItem, setDraggingItem] = useState(null);
  const dragOverrideRef = useRef(null);
  const draggingItemRef = useRef(null);
  const pendingDragEventRef = useRef(null);
  const dragFrameRef = useRef(null);
  const processDragMoveRef = useRef(null);
  const lastOrnamentInteractRef = useRef(0);

  const setOrnamentGroupRef = useCallback((id, node) => {
    if (!id) return;
    if (node) ornamentGroupRefs.current.set(id, node);
    else ornamentGroupRefs.current.delete(id);
  }, []);

  const reduxScale = useAppSelector(selectTreeScale);
  const reduxWidthScale = useAppSelector(selectTreeWidthScale);
  const reduxColor = useAppSelector(selectTreeColor);
  const reduxColorModified = useAppSelector(selectColorModified);
  const reduxTrunkColor = useAppSelector(selectTrunkColor);
  const reduxTrunkColorModified = useAppSelector(selectTrunkColorModified);
  const reduxFrostAmount = useAppSelector(selectFrostAmount);
  const reduxShowTrunk = useAppSelector(selectShowTrunk);
  const reduxRotationY = useAppSelector(selectTreeRotation);

  const scale = sharedTree ? (sharedTree.treeConfiguration?.scale ?? 1) : reduxScale;
  const widthScale = sharedTree ? (sharedTree.treeConfiguration?.widthScale ?? 1) : reduxWidthScale;
  const color = sharedTree ? (sharedTree.treeConfiguration?.foliageColor ?? '#176B38') : reduxColor;
  const colorModified = sharedTree ? Boolean(sharedTree.treeConfiguration?.colorModified) : reduxColorModified;
  const trunkColor = sharedTree ? (sharedTree.treeConfiguration?.trunkColor ?? '#4E3524') : reduxTrunkColor;
  const trunkColorModified = sharedTree
    ? (sharedTree.treeConfiguration?.trunkColorModified ??
        Boolean(sharedTree.treeConfiguration?.trunkColor))
    : reduxTrunkColorModified;
  const frostAmount = sharedTree ? (sharedTree.treeConfiguration?.frostAmount ?? 0.04) : reduxFrostAmount;
  const showTrunk = sharedTree ? (sharedTree.treeConfiguration?.showTrunk ?? true) : reduxShowTrunk;
  const rotationY = sharedTree ? (sharedTree.treeConfiguration?.rotationY ?? 0) : reduxRotationY;

  const personalItems = useAppSelector(selectOrnamentItems);
  const personalSelectedId = useAppSelector(selectSelectedOrnamentId);
  const allWishes = useAppSelector(selectAllWishes);
  const rawExistingItems = sharedTree ? (sharedTree.decorations || []) : personalItems;
  const existingItems = useMemo(
    () =>
      rawExistingItems.filter(
        (item) =>
          item?.catalogId !== 'lights' &&
          item?.catalogId !== 'topper' &&
          item?.decorationType !== 'lights' &&
          item?.decorationType !== 'topper'
      ),
    [rawExistingItems]
  );
  const activeSelectedId = sharedTree ? selectedSharedDecorationId : personalSelectedId;
  const dispatchSelectOrnament = useCallback(
    (id) => dispatch(selectOrnament(id)),
    [dispatch]
  );
  const handleSelectItem = sharedTree
    ? onSelectSharedDecoration
    : dispatchSelectOrnament;

  const memberNameById = useMemo(() => {
    const map = new Map();
    if (!sharedTree) return map;
    if (sharedTree.ownerId && sharedTree.ownerName) {
      map.set(sharedTree.ownerId, sharedTree.ownerName);
    }
    (sharedTree.members || []).forEach((m) => {
      if (m?.id && m?.name) map.set(m.id, m.name);
    });
    return map;
  }, [sharedTree]);

  const wishById = useMemo(() => {
    const map = new Map();
    (allWishes || []).forEach((w) => {
      if (w?.id) map.set(w.id, w);
    });
    return map;
  }, [allWishes]);

  const resolveDecorationLabel = (item) => {
    if (!sharedTree || !item) return null;
    if (item.contributorName) return item.contributorName;
    if (item.contributorId && memberNameById.has(item.contributorId)) {
      return memberNameById.get(item.contributorId);
    }
    return null;
  };

  const treeDecorations = useMemo(
    () =>
      existingItems
        .filter((i) => (i.shape || i.decorationType) !== 'gift' && i.category !== 'gifts')
        .map((i) =>
          sharedTree ? { ...i, contributorLabel: resolveDecorationLabel(i) } : i
        ),
    [existingItems, sharedTree, memberNameById]
  );

  const groundGifts = useMemo(
    () =>
      existingItems
        .filter((i) => (i.shape || i.decorationType) === 'gift' || i.category === 'gifts')
        .map((i) =>
          sharedTree ? { ...i, contributorLabel: resolveDecorationLabel(i) } : i
        ),
    [existingItems, sharedTree, memberNameById]
  );

  const wishOrnaments = useMemo(
    () =>
      (sharedTree?.wishDecorations || []).map((wd) => {
        const wish = wd.wishId ? wishById.get(wd.wishId) : null;
        let contributorLabel = null;
        if (wish) {
          contributorLabel = getPublicSenderLabel(wish);
        } else if (wd.contributorName) {
          contributorLabel = wd.contributorName;
        } else if (wd.contributorId && memberNameById.has(wd.contributorId)) {
          contributorLabel = memberNameById.get(wd.contributorId);
        }
        return { ...wd, contributorLabel };
      }),
    [sharedTree, wishById, memberNameById]
  );

  const baseRotationRef = useRef(0);
  const returnTargetRef = useRef(null);
  const autoSpeedFactorRef = useRef(1);
  const lastCameraSeqRef = useRef(0);

  useEffect(() => {
    baseRotationRef.current = sharedTree?.treeConfiguration?.rotationY ?? 0;
  }, [sharedTree?.id]);

  useEffect(() => {
    if (!cameraAction?.seq || cameraAction.seq === lastCameraSeqRef.current) return;
    lastCameraSeqRef.current = cameraAction.seq;
    if (autoRotate && (cameraAction.type === 'front' || cameraAction.type === 'reset')) {
      returnTargetRef.current = baseRotationRef.current;
      autoSpeedFactorRef.current = 0;
    } else if (!autoRotate && cameraAction.type === 'front') {
      returnTargetRef.current = 0;
    }
  }, [cameraAction, autoRotate]);

  useTreeAnimation(outerGroupRef, scale, widthScale);

  useFrame((_, delta) => {
    const pivot = pivotRef.current;
    if (!pivot) return;
    const dt = Math.min(delta, 0.1);

    if (isDraggingTreeRef?.current) {
      returnTargetRef.current = null;
      autoSpeedFactorRef.current = 0;
      if (liveRotationRef) pivot.rotation.y = liveRotationRef.current;
      return;
    }

    if (returnTargetRef.current !== null && liveRotationRef) {
      const target = returnTargetRef.current;
      const curr = liveRotationRef.current;
      const diff =
        ((((target - curr + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI) - Math.PI;
      if (Math.abs(diff) < 0.005) {
        liveRotationRef.current = target;
        returnTargetRef.current = null;
        if (autoRotate && autoRotateResumeAtRef) {
          autoRotateResumeAtRef.current = performance.now() + 900;
        } else if (!autoRotate) {
          onRotationSettled?.(target);
        }
      } else {
        const step = diff * Math.min(1, dt * 6.5);
        liveRotationRef.current = (((curr + step) % TWO_PI) + TWO_PI) % TWO_PI;
      }
      pivot.rotation.y = liveRotationRef.current;
      return;
    }

    if (autoRotate && liveRotationRef) {
      const nowMs = performance.now();
      const resumeAt = autoRotateResumeAtRef?.current ?? 0;
      if (nowMs >= resumeAt) {
        autoSpeedFactorRef.current = Math.min(1, autoSpeedFactorRef.current + dt * 1.4);
        liveRotationRef.current =
          (liveRotationRef.current +
            dt * AUTO_ROTATE_SPEED_RAD_PER_SEC * autoSpeedFactorRef.current) %
          TWO_PI;
      }
      pivot.rotation.y = liveRotationRef.current;
      return;
    }

    if (liveRotationRef) {
      pivot.rotation.y = liveRotationRef.current;
    }
  });

  const prepared = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.updateMatrixWorld(true);

    const trunkMeshes = [];
    const foliageMeshes = [];
    const clonedMaterials = [];
    const originalFoliageColors = new Map();
    const originalTrunkColors = new Map();
    const materialCloneCache = new Map();

    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.receiveShadow = false;

      const sourceMats = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];

      const nextMats = sourceMats.map((srcMat) => {
        if (!srcMat) return srcMat;
        if (!materialCloneCache.has(srcMat.uuid)) {
          const matClone = srcMat.clone();
          materialCloneCache.set(srcMat.uuid, matClone);
          clonedMaterials.push(matClone);

          if (isFoliageMaterial(matClone)) {
            if (matClone.color) {
              originalFoliageColors.set(matClone.uuid, matClone.color.clone());
            }
            attachSnowFrostShader(matClone);
          } else if (isTrunkMaterial(matClone) && matClone.color) {
            originalTrunkColors.set(matClone.uuid, matClone.color.clone());
          }
        }
        return materialCloneCache.get(srcMat.uuid);
      });

      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];

      const isTrunk =
        obj.name === 'foglia 2.3462_Material_0' ||
        nextMats.some((m) => isTrunkMaterial(m));

      // Only cast directional shadow from trunk; SnowContactGround handles soft canopy shadow
      // without re-rendering 1.47M foliage triangles into the shadow map every frame.
      obj.castShadow = isTrunk;

      if (isTrunk) {
        trunkMeshes.push(obj);
      } else {
        foliageMeshes.push(obj);
      }
    });

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxSpan = Math.max(size.x, size.y, size.z, 0.001);
    const normalizeScale = TARGET_TREE_HEIGHT / maxSpan;
    const isReplacementModel = trunkMeshes.some((mesh) => {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      return materials.some((material) => material?.name === 'Material.002');
    });

    // Inspect actual transformed trunk vertices (accounting for all GLB parent transforms)
    // so the lowest visible trunk vertex rests at exact Y = 0 without Box3 inflation gaps
    // or allocating thousands of temporary vertex objects.
    const vStemTmp = new THREE.Vector3();
    let actualTrunkMinY = Infinity;
    let totalTrunkVertCount = 0;
    let trunkCenterX = center.x;
    let trunkCenterZ = center.z;

    for (const tMesh of trunkMeshes) {
      const posAttr = tMesh.geometry?.attributes?.position;
      if (!posAttr) continue;
      tMesh.updateMatrixWorld(true);
      totalTrunkVertCount += posAttr.count;
      for (let i = 0; i < posAttr.count; i += 1) {
        vStemTmp.fromBufferAttribute(posAttr, i).applyMatrix4(tMesh.matrixWorld);
        if (vStemTmp.y < actualTrunkMinY) {
          actualTrunkMinY = vStemTmp.y;
        }
      }
    }

    const groundMinY =
      totalTrunkVertCount > 0 && Number.isFinite(actualTrunkMinY)
        ? actualTrunkMinY
        : box.min.y;

    const offset = [
      -center.x * normalizeScale,
      -groundMinY * normalizeScale,
      -center.z * normalizeScale,
    ];

    const crownY = (box.max.y - groundMinY) * normalizeScale;
    const maxRadius = Math.max(size.x, size.z) * 0.5 * normalizeScale;

    // Second pass over trunk vertices in normalized tree-group space:
    // find exact stemTopY and base cluster averages without allocating intermediate arrays.
    let stemTopY = -Infinity;
    let baseCount = 0;
    let sumBX = 0;
    let sumBY = 0;
    let sumBZ = 0;

    for (const tMesh of trunkMeshes) {
      const posAttr = tMesh.geometry?.attributes?.position;
      if (!posAttr) continue;
      for (let i = 0; i < posAttr.count; i += 1) {
        vStemTmp.fromBufferAttribute(posAttr, i).applyMatrix4(tMesh.matrixWorld);
        const nx = vStemTmp.x * normalizeScale + offset[0];
        const ny = vStemTmp.y * normalizeScale + offset[1];
        const nz = vStemTmp.z * normalizeScale + offset[2];
        if (ny > stemTopY) stemTopY = ny;
        if (ny <= 0.08) {
          baseCount += 1;
          sumBX += nx;
          sumBY += ny;
          sumBZ += nz;
        }
      }
    }

    let trunkBaseX = 0;
    let trunkBaseZ = 0;
    let trunkBaseContactY = 0;
    if (baseCount > 0) {
      trunkBaseX = sumBX / baseCount;
      trunkBaseZ = sumBZ / baseCount;
      // Slight natural embed (up to 0.008 units) based on actual transformed trunk base vertices
      // instead of rotated Box3 AABB corners that otherwise lift the trunk above the snow.
      trunkBaseContactY = Math.min(0.008, sumBY / baseCount);
    } else if (trunkMeshes.length > 0) {
      const trunkBox = new THREE.Box3();
      const meshBox = new THREE.Box3();
      for (const trunk of trunkMeshes) {
        meshBox.setFromObject(trunk);
        trunkBox.union(meshBox);
      }
      if (!trunkBox.isEmpty()) {
        const trunkCenter = new THREE.Vector3();
        trunkBox.getCenter(trunkCenter);
        trunkCenterX = trunkCenter.x;
        trunkCenterZ = trunkCenter.z;
      }
      trunkBaseX = trunkCenterX * normalizeScale + offset[0];
      trunkBaseZ = trunkCenterZ * normalizeScale + offset[2];
    }

    const trunkBasePos = [trunkBaseX, 0.001, trunkBaseZ];

    let crownX = trunkBaseX;
    let crownZ = trunkBaseZ;
    const resolvedCrownY = stemTopY > 0 ? Math.max(stemTopY, crownY) : crownY;
    const tipSourceMeshes =
      crownY > stemTopY && foliageMeshes.length > 0 ? foliageMeshes : trunkMeshes;

    let tipCount = 0;
    let sumTipX = 0;
    let sumTipZ = 0;
    for (const tipMesh of tipSourceMeshes) {
      const posAttr = tipMesh.geometry?.attributes?.position;
      if (!posAttr) continue;
      tipMesh.updateMatrixWorld(true);
      for (let i = 0; i < posAttr.count; i += 1) {
        vStemTmp.fromBufferAttribute(posAttr, i).applyMatrix4(tipMesh.matrixWorld);
        const ny = vStemTmp.y * normalizeScale + offset[1];
        if (ny >= resolvedCrownY - 0.08) {
          tipCount += 1;
          sumTipX += vStemTmp.x * normalizeScale + offset[0];
          sumTipZ += vStemTmp.z * normalizeScale + offset[2];
        }
      }
    }
    if (tipCount > 0) {
      crownX = sumTipX / tipCount;
      crownZ = sumTipZ / tipCount;
    }

    // Freeze static GLB child transforms now that world matrices and bounds are resolved.
    cloned.traverse((obj) => {
      if (obj !== cloned) {
        obj.matrixAutoUpdate = false;
      }
    });

    const crownPos = [crownX, resolvedCrownY, crownZ];

    // Sample actual foliage vertices in normalized tree-group space for fairy lights
    const sampleBuckets = [];
    const BUCKET_COUNT = 160;
    const MIN_BULB_SPACING = 0.16;
    const vTmp = new THREE.Vector3();
    const minLightY = 0.78;
    const maxLightY = Math.max(minLightY + 1, crownY - 0.25);

    // Collect strided foliage vertices once
    const sampledVerts = [];
    for (const fMesh of foliageMeshes) {
      const posAttr = fMesh.geometry?.attributes?.position;
      if (!posAttr) continue;
      fMesh.updateMatrixWorld(true);
      const step = Math.max(1, Math.floor(posAttr.count / 220));
      for (let i = 0; i < posAttr.count; i += step) {
        vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(fMesh.matrixWorld);
        const nx = vTmp.x * normalizeScale + offset[0];
        const ny = vTmp.y * normalizeScale + offset[1];
        const nz = vTmp.z * normalizeScale + offset[2];
        const r = Math.hypot(nx, nz);
        if (ny >= minLightY && ny <= maxLightY && r > 0.08) {
          sampledVerts.push({
            x: nx,
            y: ny,
            z: nz,
            r,
            angle: Math.atan2(nz, nx),
          });
        }
      }
    }

    // Build actual per-height radial envelope from foliage vertices (no bounding-box cone)
    const ENV_BINS = 24;
    const envRadiusByBin = new Float32Array(ENV_BINS).fill(0.25);
    for (let j = 0; j < sampledVerts.length; j += 1) {
      const sv = sampledVerts[j];
      const bin = Math.min(
        ENV_BINS - 1,
        Math.max(
          0,
          Math.floor(((sv.y - minLightY) / (maxLightY - minLightY)) * ENV_BINS)
        )
      );
      if (sv.r > envRadiusByBin[bin]) envRadiusByBin[bin] = sv.r;
    }

    const isFarEnough = (cx, cy, cz, minDist) => {
      const minSq = minDist * minDist;
      for (let p = 0; p < sampleBuckets.length; p += 1) {
        const b = sampleBuckets[p];
        const dx = cx - b[0];
        const dy = cy - b[1];
        const dz = cz - b[2];
        if (dx * dx + dy * dy + dz * dz < minSq) return false;
      }
      return true;
    };

    // Continuous spiral from tree top toward bottom, strictly using actual foliage vertices
    let runningAngle = 0;
    for (let i = 0; i < BUCKET_COUNT; i += 1) {
      const frac = i / (BUCKET_COUNT - 1);
      // Top-to-bottom progression weighted by local circumference
      const tTopToBottom = Math.sqrt(frac);
      const targetY = THREE.MathUtils.lerp(maxLightY, minLightY, tTopToBottom);
      const bin = Math.min(
        ENV_BINS - 1,
        Math.max(
          0,
          Math.floor(
            ((targetY - minLightY) / (maxLightY - minLightY)) * ENV_BINS
          )
        )
      );
      const localEnvR = envRadiusByBin[bin] * 0.85;
      if (i > 0) {
        runningAngle += 0.3 / Math.max(0.24, localEnvR);
      }
      const wrapped = runningAngle % (Math.PI * 2);
      const targetAngle = wrapped > Math.PI ? wrapped - Math.PI * 2 : wrapped;

      const findBestFoliagePoint = (maxDa, minSpacing) => {
        let best = null;
        let bestScore = Infinity;
        const yWindow = 0.26;

        for (let j = 0; j < sampledVerts.length; j += 1) {
          const sv = sampledVerts[j];
          const dy = Math.abs(sv.y - targetY);
          if (dy > yWindow) continue;
          let da = Math.abs(sv.angle - targetAngle);
          if (da > Math.PI) da = Math.PI * 2 - da;
          if (da > maxDa) continue;

          // Keep bulbs tucked right on the branch surface (0.018 outward) inside silhouette
          const len = Math.max(0.001, sv.r);
          const cx = sv.x + (sv.x / len) * 0.018;
          const cz = sv.z + (sv.z / len) * 0.018;
          if (!isFarEnough(cx, sv.y, cz, minSpacing)) continue;

          const score = dy * 2.4 + da * 1.8 - sv.r * 0.35;
          if (score < bestScore) {
            bestScore = score;
            best = { x: cx, y: sv.y, z: cz };
          }
        }
        return best;
      };

      const chosen =
        findBestFoliagePoint(0.45, MIN_BULB_SPACING) ||
        findBestFoliagePoint(0.95, MIN_BULB_SPACING * 0.8) ||
        findBestFoliagePoint(1.5, MIN_BULB_SPACING * 0.72);

      if (chosen) {
        sampleBuckets.push([chosen.x, chosen.y, chosen.z]);
      }
    }

    return {
      cloned,
      trunkMeshes,
      isReplacementModel,
      trunkMeshSet: new Set(trunkMeshes),
      foliageMeshes,
      clonedMaterials,
      originalFoliageColors,
      originalTrunkColors,
      normalizeScale,
      offset,
      crownY: resolvedCrownY,
      crownPos,
      trunkBasePos,
      trunkBaseContactY,
      maxRadius,
      fairyLightPoints: sampleBuckets,
    };
  }, [scene]);

  useLayoutEffect(() => {
    if (!prepared.isReplacementModel) return;
    const assembly = treeAssemblyRef.current;
    const parent = assembly?.parent;
    if (!assembly || !parent) return;

    // Align the actual transformed trunk base vertices (not the rotated Box3 AABB)
    // with the center snow contact height.
    parent.updateWorldMatrix(true, false);
    const parentScale = parent.getWorldScale(_worldScale).y;
    if (!Number.isFinite(parentScale) || Math.abs(parentScale) < 1e-8) return;
    const parentWorldY = parent.getWorldPosition(_worldPosition).y;

    replacementBaseLocalMinYRef.current = prepared.trunkBaseContactY;
    assembly.position.y =
      (SNOW_CONTACT_Y - parentWorldY) / parentScale -
      replacementBaseLocalMinYRef.current;
    assembly.updateMatrix();
    assembly.updateWorldMatrix(false, true);
  }, [prepared]);

  useFrame(() => {
    if (!prepared.isReplacementModel) return;
    const assembly = treeAssemblyRef.current;
    const parent = assembly?.parent;
    const baseLocalMinY = replacementBaseLocalMinYRef.current;
    if (!assembly || !parent || baseLocalMinY === null) return;

    const parentScaleY = parent.getWorldScale(_worldScale).y;
    if (!Number.isFinite(parentScaleY) || Math.abs(parentScaleY) < 1e-8) return;
    const parentWorldY = parent.getWorldPosition(_worldPosition).y;
    const nextY = (SNOW_CONTACT_Y - parentWorldY) / parentScaleY - baseLocalMinY;
    if (Math.abs(assembly.position.y - nextY) > 1e-6) {
      assembly.position.y = nextY;
    }
  });

  useEffect(() => {
    if (pivotRef.current) {
      pivotRef.current.rotation.y = liveRotationRef
        ? liveRotationRef.current
        : rotationY;
    }
  }, [prepared, rotationY, liveRotationRef]);

  useEffect(() => {
    onLoaded?.();
  }, [onLoaded, prepared]);

  useEffect(() => {
    return () => {
      for (const mat of prepared.clonedMaterials) {
        mat.dispose?.();
      }
    };
  }, [prepared]);

  useEffect(() => {
    for (const trunkMesh of prepared.trunkMeshes) {
      trunkMesh.visible = showTrunk;
      const mats = Array.isArray(trunkMesh.material)
        ? trunkMesh.material
        : [trunkMesh.material];

      for (const mat of mats) {
        applyMaterialTint(
          mat,
          trunkColor,
          prepared.originalTrunkColors.get(mat?.uuid),
          trunkColorModified
        );
      }
    }
  }, [prepared, showTrunk, trunkColor, trunkColorModified]);

  useEffect(() => {
    for (const foliageMesh of prepared.foliageMeshes) {
      const mats = Array.isArray(foliageMesh.material)
        ? foliageMesh.material
        : [foliageMesh.material];

      for (const mat of mats) {
        if (!mat) continue;
        if (mat.userData?.uFrost) {
          mat.userData.uFrost.value = frostAmount;
        }
        applyMaterialTint(
          mat,
          color,
          prepared.originalFoliageColors.get(mat.uuid),
          colorModified
        );
      }
    }
  }, [prepared, color, colorModified, frostAmount]);

  const processDragMove = () => {
    const pointer = pendingDragEventRef.current;
    const item = draggingItemRef.current;
    if (!pointer || !item || !outerGroupRef.current) return;
    pendingDragEventRef.current = null;

    const shape = item.shape || item.decorationType || 'bauble';
    const mode = shape === 'gift' ? 'ground' : 'surface';
    if (mode !== pointer.targetMode) return;

    const dragId = item.id || item.decorationId;
    const otherItems = existingItems.filter(
      (i) => (i.id || i.decorationId) !== dragId
    );
    const pseudoCatalog = {
      id: item.type || shape,
      name: item.name || shape,
      category: item.category || 'all',
      shape,
      defaultColor: item.color || '#D92626',
      metalness: item.metalness ?? 0.45,
      roughness: item.roughness ?? 0.25,
      baseScale: item.scale ?? 0.16,
      placementMode: mode,
    };
    const placementGroup =
      mode === 'surface'
        ? treeAssemblyRef.current || outerGroupRef.current
        : outerGroupRef.current;
    const placementEvent = {
      point: pointer.point,
      object: pointer.object,
      face: pointer.faceNormal ? { normal: pointer.faceNormal } : null,
    };
    const result = computeSmartPlacement({
      event: placementEvent,
      catalogItem: pseudoCatalog,
      outerGroup: placementGroup,
      crownY: prepared.crownY,
      widthScale,
      existingItems: otherItems,
      trunkMeshSet: prepared.trunkMeshSet,
    });

    if (!result.ok) return;
    const preview = {
      id: dragId,
      position: result.ornament.position,
      rotation: result.ornament.rotation,
      hasMoved: true,
    };
    dragOverrideRef.current = preview;
    const group = ornamentGroupRefs.current.get(dragId);
    if (group) {
      group.position.set(...preview.position);
      group.rotation.set(...preview.rotation);
      group.updateMatrix();
    }
  };
  processDragMoveRef.current = processDragMove;

  useEffect(() => {
    if (!draggingItem) return undefined;

    const handlePointerUp = () => {
      if (dragFrameRef.current !== null) {
        cancelAnimationFrame(dragFrameRef.current);
        dragFrameRef.current = null;
      }
      // Flush the most recent pointer sample before committing, even if its RAF has not run.
      processDragMoveRef.current?.();
      const latest = dragOverrideRef.current;
      const itemId = draggingItem.id || draggingItem.decorationId;
      if (latest?.hasMoved && latest.id === itemId) {
        const updates = {
          position: latest.position,
          rotation: latest.rotation,
        };
        if (sharedTree) {
          if (useCloudShared) {
            dispatch(
              updateCloudSharedContribution({
                treeId: sharedTree.id,
                decorationId: itemId,
                contributorId: currentUserId,
                updates,
              })
            )
              .unwrap()
              .catch((error) => onPlacementRejected?.(error));
          } else {
            dispatch(
              updateOwnContribution({
                sharedTreeId: sharedTree.sharedTreeId,
                decorationId: itemId,
                contributorId: currentUserId,
                updates,
              })
            );
          }
        } else {
          dispatch(updateOrnament({ id: itemId, changes: updates }));
        }
      }

      draggingItemRef.current = null;
      pendingDragEventRef.current = null;
      dragOverrideRef.current = null;
      setDraggingItem(null);
      onDraggingChange?.(false);
    };

    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('blur', handlePointerUp);
    return () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', handlePointerUp);
    };
  }, [draggingItem, sharedTree, useCloudShared, currentUserId, dispatch, onDraggingChange, onPlacementRejected]);

  useEffect(
    () => () => {
      if (dragFrameRef.current !== null) {
        cancelAnimationFrame(dragFrameRef.current);
      }
      dragFrameRef.current = null;
      pendingDragEventRef.current = null;
      draggingItemRef.current = null;
      dragOverrideRef.current = null;
      ornamentGroupRefs.current.clear();
    },
    []
  );

  const handleStartDrag = (item) => {
    lastOrnamentInteractRef.current = performance.now();
    if (readOnly) return;
    if (sharedTree && (!currentUserId || item.contributorId !== currentUserId)) {
      onPlacementRejected?.(
        `Only ${item.contributorName || 'the contributor'} can move this decoration.`
      );
      return;
    }
    if (sharedTree && getParticipantContribution(sharedTree, currentUserId).isCompleted) {
      onPlacementRejected?.(
        'Your decoration is complete! Your contributions are now locked.'
      );
      return;
    }
    draggingItemRef.current = item;
    dragOverrideRef.current = {
      id: item.id || item.decorationId,
      position: item.position || [0, 1, 0],
      rotation: item.rotation || [0, 0, 0],
      hasMoved: false,
    };
    setDraggingItem(item);
    onDraggingChange?.(true);
  };

  const handleDragMove = (e, targetMode) => {
    const item = draggingItemRef.current;
    if (!item || !outerGroupRef.current) return;
    const shape = item.shape || item.decorationType || 'bauble';
    const mode = shape === 'gift' ? 'ground' : 'surface';
    if (mode !== targetMode) return;

    e.stopPropagation();
    pendingDragEventRef.current = {
      point: e.point.clone(),
      object: e.object,
      faceNormal: e.face?.normal?.clone() || null,
      targetMode,
    };
    if (dragFrameRef.current === null) {
      dragFrameRef.current = requestAnimationFrame(() => {
        dragFrameRef.current = null;
        processDragMoveRef.current?.();
      });
    }
  };

  const handleTreeClick = (e) => {
    // Ignore clicks on/immediately after ornament interaction, orbit drags, or read-only trees
    if (
      readOnly ||
      draggingItem ||
      e.delta > 16 ||
      performance.now() - lastOrnamentInteractRef.current < 300
    ) {
      return;
    }
    const state = store.getState();
    const currentSection = selectActiveSection(state);
    const currentCatalogId = selectActiveCatalogId(state);
    if (!DECORATE_SECTIONS.has(currentSection) || !currentCatalogId) return;

    const catalogItem = DECORATION_ITEMS.find((d) => d.id === currentCatalogId);
    if (!catalogItem || !outerGroupRef.current) return;
    if (currentSection === 'decorate' && catalogItem.placementMode === 'ground') {
      return;
    }

    if (sharedTree) {
      const validation = validateSharedContribution({
        tree: sharedTree,
        contributorId: currentUserId,
        catalogId: catalogItem.id,
      });
      if (!validation.allowed) {
        onPlacementRejected?.(validation.reason);
        return;
      }
    } else {
      const validation = validatePersonalContribution({
        items: state.ornaments?.items || [],
        lights: state.ornaments?.lights || null,
        topper: state.topper || null,
        catalogId: catalogItem.id,
      });
      if (!validation.allowed) {
        onPlacementRejected?.(validation.reason);
        return;
      }
    }

    e.stopPropagation();

    const result = computeSmartPlacement({
      event: e,
      catalogItem,
      outerGroup: treeAssemblyRef.current || outerGroupRef.current,
      crownY: prepared.crownY,
      widthScale,
      existingItems,
      trunkMeshSet: prepared.trunkMeshSet,
    });

    if (!result.ok) {
      onPlacementRejected?.(result.reason);
      return;
    }

    if (sharedTree) {
      onPlaceSharedDecoration?.(result.ornament);
    } else {
      dispatch(addOrnament(result.ornament));
      trackEvent('decoration_added', {
        tree_type: 'personal',
        decoration_type:
          result.ornament.category === 'gifts' || result.ornament.shape === 'gift'
            ? 'gift'
            : 'ornament',
      });
    }
  };

  const handleGroundClick = (e) => {
    if (
      readOnly ||
      draggingItem ||
      e.delta > 16 ||
      performance.now() - lastOrnamentInteractRef.current < 300
    ) {
      return;
    }

    // If an existing gift/ornament was hit in this ray, select it instead of placing a new gift
    if (Array.isArray(e.intersections) && e.intersections.length > 0) {
      for (const hit of e.intersections) {
        let curr = hit.object;
        while (curr) {
          if (typeof curr.name === 'string' && curr.name.startsWith('ornament-')) {
            const hitId = curr.name.slice('ornament-'.length);
            e.stopPropagation();
            if (sharedTree) {
              onSelectSharedDecoration?.(hitId);
            } else {
              dispatch(selectOrnament(hitId));
            }
            onOrnamentSelected?.(hitId);
            return;
          }
          curr = curr.parent;
        }
      }
    }

    const state = store.getState();
    const currentSection = selectActiveSection(state);
    const currentCatalogId = selectActiveCatalogId(state);
    if (!DECORATE_SECTIONS.has(currentSection) || !currentCatalogId) return;
    const catalogItem = DECORATION_ITEMS.find((d) => d.id === currentCatalogId);
    if (!catalogItem || catalogItem.placementMode !== 'ground' || !outerGroupRef.current) {
      return;
    }

    if (sharedTree) {
      const validation = validateSharedContribution({
        tree: sharedTree,
        contributorId: currentUserId,
        catalogId: catalogItem.id,
      });
      if (!validation.allowed) {
        onPlacementRejected?.(validation.reason);
        return;
      }
    } else {
      const validation = validatePersonalContribution({
        items: state.ornaments?.items || [],
        lights: state.ornaments?.lights || null,
        topper: state.topper || null,
        catalogId: catalogItem.id,
      });
      if (!validation.allowed) {
        onPlacementRejected?.(validation.reason);
        return;
      }
    }

    e.stopPropagation();

    const result = computeSmartPlacement({
      event: e,
      catalogItem,
      outerGroup: outerGroupRef.current,
      crownY: prepared.crownY,
      widthScale,
      existingItems,
      trunkMeshSet: prepared.trunkMeshSet,
    });

    if (!result.ok) {
      onPlacementRejected?.(result.reason);
      return;
    }

    if (sharedTree) {
      onPlaceSharedDecoration?.(result.ornament);
    } else {
      dispatch(addOrnament(result.ornament));
      trackEvent('decoration_added', {
        tree_type: 'personal',
        decoration_type:
          result.ornament.category === 'gifts' || result.ornament.shape === 'gift'
            ? 'gift'
            : 'ornament',
      });
    }
  };

  const { trunkAoMap, snowCollarMap } = useMemo(() => {
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 128;
    aoCanvas.height = 128;
    const aoCtx = aoCanvas.getContext('2d');
    const aoGrad = aoCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
    aoGrad.addColorStop(0, 'rgba(26, 36, 52, 0.52)');
    aoGrad.addColorStop(0.32, 'rgba(30, 42, 60, 0.26)');
    aoGrad.addColorStop(0.68, 'rgba(34, 48, 68, 0.07)');
    aoGrad.addColorStop(1, 'rgba(34, 48, 68, 0)');
    aoCtx.fillStyle = aoGrad;
    aoCtx.fillRect(0, 0, 128, 128);
    const aoTex = new THREE.CanvasTexture(aoCanvas);
    aoTex.colorSpace = THREE.SRGBColorSpace;

    // Subtle snow accumulation collar right where the trunk meets the snow
    const colCanvas = document.createElement('canvas');
    colCanvas.width = 128;
    colCanvas.height = 128;
    const colCtx = colCanvas.getContext('2d');
    const colGrad = colCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
    colGrad.addColorStop(0, 'rgba(226, 236, 248, 0.55)');
    colGrad.addColorStop(0.45, 'rgba(218, 230, 244, 0.34)');
    colGrad.addColorStop(0.8, 'rgba(208, 222, 240, 0.1)');
    colGrad.addColorStop(1, 'rgba(208, 222, 240, 0)');
    colCtx.fillStyle = colGrad;
    colCtx.fillRect(0, 0, 128, 128);
    const colTex = new THREE.CanvasTexture(colCanvas);
    colTex.colorSpace = THREE.SRGBColorSpace;

    return { trunkAoMap: aoTex, snowCollarMap: colTex };
  }, []);

  useEffect(() => {
    return () => {
      trunkAoMap.dispose();
      snowCollarMap.dispose();
    };
  }, [trunkAoMap, snowCollarMap]);

  return (
    <group ref={outerGroupRef} name="christmas-tree" position={[0, 0, 0]}>
      <group name="christmas-tree-view-zoom" scale={viewZoomScale}>
      {/* Rotate the complete tree assembly around its central vertical trunk axis */}
      <group
        ref={pivotRef}
        name="christmas-tree-pivot"
        position={[prepared.trunkBasePos[0], 0, prepared.trunkBasePos[2]]}
      >
        <group
          ref={treeAssemblyRef}
          position={[-prepared.trunkBasePos[0], 0, -prepared.trunkBasePos[2]]}
        >
          <group
            position={prepared.offset}
            scale={[
              prepared.normalizeScale,
              prepared.normalizeScale,
              prepared.normalizeScale,
            ]}
          >
            <primitive
              object={prepared.cloned}
              onClick={handleTreeClick}
              onPointerMove={draggingItem ? (e) => handleDragMove(e, 'surface') : undefined}
            />
          </group>

          {/* Compact soft contact shadow & subtle snow-collar transition at exact trunk base */}
          {showTrunk && (
            <>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[
                  prepared.trunkBasePos[0],
                  0.0006,
                  prepared.trunkBasePos[2],
                ]}
                raycast={() => null}
              >
                <planeGeometry args={[0.92, 0.92]} />
                <meshBasicMaterial
                  map={snowCollarMap}
                  transparent
                  depthWrite={false}
                />
              </mesh>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={prepared.trunkBasePos}
                raycast={() => null}
              >
                <planeGeometry args={[1.55, 1.55]} />
                <meshBasicMaterial
                  map={trunkAoMap}
                  transparent
                  depthWrite={false}
                />
              </mesh>
            </>
          )}

          <TreeTopper
            crownY={prepared.crownY}
            crownPos={prepared.crownPos}
            widthScale={widthScale}
            topperOverride={sharedTree?.topper || null}
          />
          <TreeFairyLights
            treeHeight={prepared.crownY}
            maxRadius={prepared.maxRadius}
            lightPoints={prepared.fairyLightPoints}
            widthScale={widthScale}
            lightsOverride={sharedTree?.lighting || null}
          />
          <TreeOrnaments
            itemsOverride={treeDecorations}
            selectedIdOverride={activeSelectedId}
            onSelectOverride={handleSelectItem}
            onStartDrag={readOnly ? null : handleStartDrag}
            onObjectRef={setOrnamentGroupRef}
            widthScale={widthScale}
            interactive={!readOnly}
            showContributorLabels={false}
          />
          {wishOrnaments.length > 0 && (
            <TreeOrnaments
              itemsOverride={wishOrnaments}
              widthScale={widthScale}
              interactive={false}
              showContributorLabels={Boolean(sharedTree)}
              onSelectWish={onSelectWish}
            />
          )}
        </group>
      </group>
      </group>

      {/* Ground click target for placing gifts around the base of the tree (stationary) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.003, 0]}
        onClick={handleGroundClick}
        onPointerMove={draggingItem ? (e) => handleDragMove(e, 'ground') : undefined}
      >
        <circleGeometry args={[2.6, 32]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Holiday gifts remain stationary on the snowy ground */}
      <TreeOrnaments
        itemsOverride={groundGifts}
        selectedIdOverride={activeSelectedId}
        onSelectOverride={handleSelectItem}
        onStartDrag={readOnly ? null : handleStartDrag}
        onObjectRef={setOrnamentGroupRef}
        widthScale={widthScale}
        interactive={!readOnly}
        showContributorLabels={false}
      />
    </group>
  );
}

export default memo(ChristmasTree);
