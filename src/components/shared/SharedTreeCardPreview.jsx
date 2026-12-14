import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  createBellGeometry,
  createCandyCaneGeometry,
  createCandyCaneStripeTexture,
  createStarGeometry,
} from '../canvas/ornamentGeometries';
import TreeTopper from '../canvas/TreeTopper';
import { getAdaptiveGraphicsProfile } from '../../utils/mobileGraphicsSettings';
import cleanVillageBg from '../../assets/backgrounds/christmas-village-card.webp';

// Optimized 2-mesh GLB (2.01 MiB, 146k tris) preserving normals, foliage & trunk customization
const MODEL_PATH = '/models/christmas-tree/christmas-tree-ar.glb';
const TARGET_TREE_HEIGHT = 4.3;

function attachSnowFrostShader(material, frostAmount) {
  if (material.userData?.snowShaderAttached) {
    material.userData.uFrost.value = frostAmount;
    return;
  }
  material.userData.uFrost = { value: frostAmount };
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

class PreviewErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function deterministicUnit(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function sampleFoliageSpiralLightPoints({
  foliageMeshes,
  normalizeScale,
  offset,
  crownY,
  bucketCount = 128,
}) {
  const minLightY = 0.72;
  const maxLightY = Math.max(minLightY + 1, crownY - 0.24);
  const sampledVerts = [];
  const vTmp = new THREE.Vector3();

  for (const fMesh of foliageMeshes) {
    const posAttr = fMesh.geometry?.attributes?.position;
    if (!posAttr) continue;
    const count = posAttr.count;
    const stride = Math.max(1, Math.floor(count / 2400));
    for (let i = 0; i < count; i += stride) {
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

  if (sampledVerts.length === 0) return [];

  const ENV_BINS = 24;
  const envRadiusByBin = new Float32Array(ENV_BINS).fill(0.25);
  for (let j = 0; j < sampledVerts.length; j += 1) {
    const sv = sampledVerts[j];
    const bin = Math.min(
      ENV_BINS - 1,
      Math.max(0, Math.floor(((sv.y - minLightY) / (maxLightY - minLightY)) * ENV_BINS))
    );
    if (sv.r > envRadiusByBin[bin]) envRadiusByBin[bin] = sv.r;
  }

  const points = [];
  const MIN_BULB_SPACING = 0.14;
  const isFarEnough = (cx, cy, cz, minDist) => {
    const minSq = minDist * minDist;
    for (let p = 0; p < points.length; p += 1) {
      const b = points[p];
      const dx = cx - b[0];
      const dy = cy - b[1];
      const dz = cz - b[2];
      if (dx * dx + dy * dy + dz * dz < minSq) return false;
    }
    return true;
  };

  let runningAngle = 0;
  for (let i = 0; i < bucketCount; i += 1) {
    const frac = i / Math.max(1, bucketCount - 1);
    const tTopToBottom = Math.sqrt(frac);
    const targetY = THREE.MathUtils.lerp(maxLightY, minLightY, tTopToBottom);
    const bin = Math.min(
      ENV_BINS - 1,
      Math.max(0, Math.floor(((targetY - minLightY) / (maxLightY - minLightY)) * ENV_BINS))
    );
    const localEnvR = envRadiusByBin[bin] * 0.85;
    if (i > 0) {
      runningAngle += 0.34 / Math.max(0.24, localEnvR);
    }
    const wrapped = runningAngle % (Math.PI * 2);
    const targetAngle = wrapped > Math.PI ? wrapped - Math.PI * 2 : wrapped;

    const findBestFoliagePoint = (maxDa, minSpacing) => {
      let best = null;
      let bestScore = Infinity;
      const yWindow = 0.28;

      for (let j = 0; j < sampledVerts.length; j += 1) {
        const sv = sampledVerts[j];
        const dy = Math.abs(sv.y - targetY);
        if (dy > yWindow) continue;
        let da = Math.abs(sv.angle - targetAngle);
        if (da > Math.PI) da = Math.PI * 2 - da;
        if (da > maxDa) continue;

        const len = Math.max(0.001, sv.r);
        const cx = sv.x + (sv.x / len) * 0.022;
        const cz = sv.z + (sv.z / len) * 0.022;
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
      points.push([chosen.x, chosen.y, chosen.z]);
    }
  }

  return points;
}

function SharedPreviewLights({
  treeHeight,
  maxRadius,
  lighting,
  lightPoints = null,
  widthScale = 1,
  bulbCount = 108,
}) {
  const meshRef = useRef(null);
  const haloRef = useRef(null);
  const bulbGeo = useMemo(() => new THREE.SphereGeometry(0.042, 8, 8), []);

  useEffect(() => () => bulbGeo.dispose(), [bulbGeo]);

  const activeCount =
    Array.isArray(lightPoints) && lightPoints.length > 0
      ? Math.min(bulbCount, lightPoints.length)
      : bulbCount;

  useEffect(() => {
    const mesh = meshRef.current;
    const halo = haloRef.current;
    if (!mesh || !lighting?.enabled) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const haloColor = new THREE.Color();
    const palette =
      lighting.colors?.length > 0
        ? lighting.colors
        : [lighting.color || '#FFD36A'];
    const minY = 0.72;
    const maxY = Math.max(minY + 1, treeHeight - 0.24);
    const invW = 1 / Math.max(widthScale, 0.5);
    const brightnessFactor = THREE.MathUtils.clamp(
      lighting.brightness ?? 1.08,
      0.75,
      1.25
    );

    for (let i = 0; i < activeCount; i += 1) {
      const bulbScale = 0.88 + deterministicUnit(i + 307) * 0.26;
      if (Array.isArray(lightPoints) && lightPoints[i]) {
        const [px, py, pz] = lightPoints[i];
        dummy.position.set(px, py, pz);
      } else {
        const t = i / Math.max(1, activeCount - 1);
        const y = THREE.MathUtils.lerp(maxY, minY, Math.sqrt(t));
        const angle = t * Math.PI * 2 * 9.5 + (deterministicUnit(i + 101) - 0.5) * 0.2;
        const r = Math.max(0.14, Math.pow(1 - t, 0.85) * maxRadius * 0.92);
        dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      }

      dummy.scale.set(bulbScale * invW, bulbScale, bulbScale * invW);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (halo) {
        dummy.scale.set(
          bulbScale * 1.85 * invW,
          bulbScale * 1.85,
          bulbScale * 1.85 * invW
        );
        dummy.updateMatrix();
        halo.setMatrixAt(i, dummy.matrix);
      }

      const hex = palette[i % palette.length];
      color.set(hex).multiplyScalar(brightnessFactor);
      mesh.setColorAt(i, color);

      if (halo) {
        haloColor.set(hex);
        halo.setColorAt(i, haloColor);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (halo) {
      halo.instanceMatrix.needsUpdate = true;
      if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
    }
  }, [treeHeight, maxRadius, lighting, lightPoints, widthScale, activeCount]);

  if (!lighting?.enabled) return null;

  return (
    <group name="shared-preview-lights">
      <instancedMesh
        key={`bulbs-${activeCount}`}
        ref={meshRef}
        args={[bulbGeo, undefined, activeCount]}
      >
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
      <instancedMesh
        key={`halos-${activeCount}`}
        ref={haloRef}
        args={[bulbGeo, undefined, activeCount]}
      >
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}

function SharedPreviewDecorations({ decorations }) {
  const assets = useMemo(() => {
    const caneStripeMap = createCandyCaneStripeTexture();
    const colorMatCache = new Map();
    const getColorMat = (key, factory) => {
      if (!colorMatCache.has(key)) {
        colorMatCache.set(key, factory());
      }
      return colorMatCache.get(key);
    };
    return {
      star: createStarGeometry(5, 0.48, 0.21, 0.1),
      bell: createBellGeometry(),
      cane: createCandyCaneGeometry(),
      caneStripeMap,
      // Shared primitive geometries to avoid per-decoration GPU buffer allocations
      giftBoxGeo: new THREE.BoxGeometry(0.85, 0.8, 0.85),
      giftRibbonXGeo: new THREE.BoxGeometry(0.88, 0.82, 0.14),
      giftRibbonZGeo: new THREE.BoxGeometry(0.14, 0.82, 0.88),
      baubleSphereGeo: new THREE.SphereGeometry(0.5, 14, 14),
      baubleCapGeo: new THREE.CylinderGeometry(0.11, 0.135, 0.12, 10),
      bellClapperGeo: new THREE.SphereGeometry(0.115, 10, 10),
      snowmanBodyGeo: new THREE.SphereGeometry(0.35, 14, 14),
      snowmanHeadGeo: new THREE.SphereGeometry(0.25, 14, 14),
      snowmanScarfGeo: new THREE.TorusGeometry(0.215, 0.048, 8, 16),
      snowmanHatBrimGeo: new THREE.CylinderGeometry(0.23, 0.23, 0.04, 14),
      snowmanHatTopGeo: new THREE.CylinderGeometry(0.15, 0.15, 0.18, 14),
      snowmanEyeGeo: new THREE.SphereGeometry(0.032, 8, 8),
      snowmanCarrotGeo: new THREE.ConeGeometry(0.035, 0.14, 10),
      bowLoopGeo: new THREE.TorusGeometry(0.2, 0.07, 8, 16),
      goldMat: new THREE.MeshStandardMaterial({ color: '#D6AD43', metalness: 0.75, roughness: 0.24 }),
      crimsonMat: new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.48 }),
      hatDarkMat: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72 }),
      coalMat: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35 }),
      carrotMat: new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.52 }),
      colorMatCache,
      getColorMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      assets.star.dispose();
      assets.bell.dispose();
      assets.cane.dispose();
      assets.caneStripeMap?.dispose?.();
      assets.giftBoxGeo.dispose();
      assets.giftRibbonXGeo.dispose();
      assets.giftRibbonZGeo.dispose();
      assets.baubleSphereGeo.dispose();
      assets.baubleCapGeo.dispose();
      assets.bellClapperGeo.dispose();
      assets.snowmanBodyGeo.dispose();
      assets.snowmanHeadGeo.dispose();
      assets.snowmanScarfGeo.dispose();
      assets.snowmanHatBrimGeo.dispose();
      assets.snowmanHatTopGeo.dispose();
      assets.snowmanEyeGeo.dispose();
      assets.snowmanCarrotGeo.dispose();
      assets.bowLoopGeo.dispose();
      assets.goldMat.dispose();
      assets.crimsonMat.dispose();
      assets.hatDarkMat.dispose();
      assets.coalMat.dispose();
      assets.carrotMat.dispose();
      for (const mat of assets.colorMatCache.values()) {
        mat.dispose?.();
      }
      assets.colorMatCache.clear();
    };
  }, [assets]);

  if (!decorations || decorations.length === 0) return null;

  return (
    <group name="shared-tree-decorations">
      {decorations.map((dec, idx) => {
        const shape = dec.decorationType || dec.shape || dec.type || 'bauble';
        const s = dec.scale ?? (shape === 'gift' ? 0.33 : 0.16);
        const pos = dec.position || [0, 1.5, 0.8];
        const rot = dec.rotation || [0, 0, 0];
        const key = dec.decorationId || dec.id || `dec-${idx}`;
        const c = dec.color || '#D92626';

        if (shape === 'gift') {
          const giftMat = assets.getColorMat(`gift:${c}`, () =>
            new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })
          );
          return (
            <group key={key} position={pos} rotation={rot} scale={s}>
              <mesh position={[0, 0.4, 0]} geometry={assets.giftBoxGeo} material={giftMat} />
              <mesh position={[0, 0.41, 0]} geometry={assets.giftRibbonXGeo} material={assets.goldMat} />
              <mesh position={[0, 0.41, 0]} geometry={assets.giftRibbonZGeo} material={assets.goldMat} />
            </group>
          );
        }

        return (
          <group key={key} position={pos} rotation={rot} scale={s}>
            {shape === 'bauble' && (
              <group>
                <mesh
                  geometry={assets.baubleSphereGeo}
                  material={assets.getColorMat(`bauble:${c}`, () =>
                    new THREE.MeshStandardMaterial({ color: c, metalness: 0.75, roughness: 0.18 })
                  )}
                />
                <mesh position={[0, 0.49, 0]} geometry={assets.baubleCapGeo} material={assets.goldMat} />
              </group>
            )}
            {shape === 'bell' && (
              <group>
                <mesh
                  geometry={assets.bell}
                  material={assets.getColorMat(`bell:${c}`, () =>
                    new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness: 0.2 })
                  )}
                />
                <mesh position={[0, -0.46, 0]} geometry={assets.bellClapperGeo} material={assets.goldMat} />
              </group>
            )}
            {shape === 'star' && (
              <mesh
                geometry={assets.star}
                material={assets.getColorMat(`star:${c}`, () =>
                  new THREE.MeshStandardMaterial({
                    color: c,
                    metalness: 0.78,
                    roughness: 0.18,
                    emissive: c,
                    emissiveIntensity: 0.32,
                  })
                )}
              />
            )}
            {shape === 'candycane' && (
              <mesh
                geometry={assets.cane}
                material={assets.getColorMat(`cane:${assets.caneStripeMap ? 'stripe' : c}`, () =>
                  new THREE.MeshStandardMaterial({
                    color: assets.caneStripeMap ? '#FFFFFF' : dec.color || '#EF4444',
                    map: assets.caneStripeMap || null,
                    roughness: 0.32,
                  })
                )}
              />
            )}
            {shape === 'snowman' && (
              <group>
                <mesh
                  position={[0, -0.22, 0]}
                  geometry={assets.snowmanBodyGeo}
                  material={assets.getColorMat(`snowman:${dec.color || '#F8FAFC'}`, () =>
                    new THREE.MeshStandardMaterial({
                      color: dec.color || '#F8FAFC',
                      roughness: 0.52,
                      metalness: 0.04,
                    })
                  )}
                />
                <mesh
                  position={[0, 0.2, 0]}
                  geometry={assets.snowmanHeadGeo}
                  material={assets.getColorMat(`snowman:${dec.color || '#F8FAFC'}`, () =>
                    new THREE.MeshStandardMaterial({
                      color: dec.color || '#F8FAFC',
                      roughness: 0.52,
                      metalness: 0.04,
                    })
                  )}
                />
                <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={assets.snowmanScarfGeo} material={assets.crimsonMat} />
                <mesh position={[0, 0.42, 0]} geometry={assets.snowmanHatBrimGeo} material={assets.hatDarkMat} />
                <mesh position={[0, 0.56, 0]} geometry={assets.snowmanHatTopGeo} material={assets.hatDarkMat} />
                <mesh position={[-0.08, 0.25, 0.215]} geometry={assets.snowmanEyeGeo} material={assets.coalMat} />
                <mesh position={[0.08, 0.25, 0.215]} geometry={assets.snowmanEyeGeo} material={assets.coalMat} />
                <mesh position={[0, 0.19, 0.28]} rotation={[Math.PI / 2, 0, 0]} geometry={assets.snowmanCarrotGeo} material={assets.carrotMat} />
              </group>
            )}
            {shape === 'bow' && (
              <group>
                <mesh
                  position={[-0.22, 0, 0]}
                  rotation={[0, 0, 0.35]}
                  geometry={assets.bowLoopGeo}
                  material={assets.getColorMat(`bow:${c}`, () =>
                    new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })
                  )}
                />
                <mesh
                  position={[0.22, 0, 0]}
                  rotation={[0, 0, -0.35]}
                  geometry={assets.bowLoopGeo}
                  material={assets.getColorMat(`bow:${c}`, () =>
                    new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 })
                  )}
                />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

function SharedTreeScene({
  treeConfiguration,
  decorations,
  topper,
  lighting,
  animateRotation,
  isInView,
  bulbCount,
}) {
  const rotGroupRef = useRef(null);
  const { scene } = useGLTF(MODEL_PATH);

  // Clone GLB once per component mount; apply config updates without re-cloning
  const prepared = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.updateMatrixWorld(true);

    const clonedMaterials = [];
    const foliageMaterials = [];
    const trunkMaterials = [];
    const materialCloneCache = new Map();
    const trunkMeshes = [];
    const foliageMeshes = [];

    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = srcMats.map((srcMat) => {
        if (!srcMat) return srcMat;
        if (!materialCloneCache.has(srcMat.uuid)) {
          const matClone = srcMat.clone();
          materialCloneCache.set(srcMat.uuid, matClone);
          clonedMaterials.push(matClone);

          if (matClone.name === 'Foliage_AR' || matClone.name === 'Material.001') {
            if (!matClone.userData.baseColor) {
              matClone.userData.baseColor = matClone.color.clone();
            }
            attachSnowFrostShader(matClone, 0);
            foliageMaterials.push(matClone);
          } else if (matClone.name === 'Trunk_AR' || matClone.name === 'Material') {
            if (!matClone.userData.baseColor) {
              matClone.userData.baseColor = matClone.color.clone();
            }
            trunkMaterials.push(matClone);
          }
        }
        return materialCloneCache.get(srcMat.uuid);
      });

      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
      if (
        obj.name === 'Trunk' ||
        obj.name === 'foglia 2.3462_Material_0' ||
        nextMats.some((m) => m?.name === 'Trunk_AR' || m?.name === 'Material')
      ) {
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

    let groundMinY = box.min.y;
    if (trunkMeshes.length > 0) {
      const trunkBox = new THREE.Box3();
      const meshBox = new THREE.Box3();
      for (const trunk of trunkMeshes) {
        meshBox.setFromObject(trunk);
        trunkBox.union(meshBox);
      }
      if (!trunkBox.isEmpty()) groundMinY = trunkBox.min.y;
    }

    const offset = [
      -center.x * normalizeScale,
      -groundMinY * normalizeScale,
      -center.z * normalizeScale,
    ];
    const crownY = (box.max.y - groundMinY) * normalizeScale;
    const maxRadius = Math.min(
      Math.max(size.x, size.z) * 0.5 * normalizeScale * 0.54,
      1.38
    );
    const fairyLightPoints = sampleFoliageSpiralLightPoints({
      foliageMeshes,
      normalizeScale,
      offset,
      crownY,
      bucketCount: 128,
    });

    return {
      cloned,
      clonedMaterials,
      foliageMaterials,
      trunkMaterials,
      trunkMeshes,
      normalizeScale,
      offset,
      crownY,
      maxRadius,
      fairyLightPoints,
    };
  }, [scene]);

  // Apply tree customization changes in-place without re-cloning geometry
  useEffect(() => {
    const frost = treeConfiguration?.frostAmount ?? 0;
    for (const mat of prepared.foliageMaterials) {
      if (treeConfiguration?.colorModified && treeConfiguration?.foliageColor) {
        mat.color.set(treeConfiguration.foliageColor);
      } else if (mat.userData.baseColor) {
        mat.color.copy(mat.userData.baseColor);
      }
      if (mat.userData?.uFrost) {
        mat.userData.uFrost.value = frost;
      }
    }

    for (const mat of prepared.trunkMaterials) {
      if (
        treeConfiguration?.trunkColorModified ||
        (treeConfiguration?.trunkColor && treeConfiguration.trunkColor !== '#4E3524')
      ) {
        mat.color.set(treeConfiguration.trunkColor || '#4E3524');
      } else if (mat.userData.baseColor) {
        mat.color.copy(mat.userData.baseColor);
      }
    }

    const showTrunk = treeConfiguration?.showTrunk !== false;
    for (const trunk of prepared.trunkMeshes) {
      trunk.visible = showTrunk;
    }
  }, [prepared, treeConfiguration]);

  useEffect(() => {
    return () => {
      for (const mat of prepared.clonedMaterials) {
        mat.dispose?.();
      }
    };
  }, [prepared]);

  useFrame((_, delta) => {
    if (!animateRotation || !isInView || !rotGroupRef.current) return;
    rotGroupRef.current.rotation.y += delta * 0.18;
  });

  const s = treeConfiguration?.scale || 1;
  const w = treeConfiguration?.widthScale || 1;
  const initialRotationY = treeConfiguration?.rotationY || 0;

  return (
    <group
      ref={rotGroupRef}
      rotation={[0, initialRotationY, 0]}
      scale={[s * w, s, s * w]}
    >
      <group
        position={prepared.offset}
        scale={[
          prepared.normalizeScale,
          prepared.normalizeScale,
          prepared.normalizeScale,
        ]}
      >
        <primitive object={prepared.cloned} />
      </group>

      <TreeTopper
        crownY={prepared.crownY}
        widthScale={w}
        topperOverride={topper}
      />
      <SharedPreviewLights
        treeHeight={prepared.crownY}
        maxRadius={prepared.maxRadius}
        lighting={lighting}
        lightPoints={prepared.fairyLightPoints}
        widthScale={w}
        bulbCount={bulbCount}
      />
      <SharedPreviewDecorations decorations={decorations} />
    </group>
  );
}

function SharedPreviewCamera() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 2.45, 8.1);
    camera.lookAt(0, 2.22, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

export default function SharedTreeCardPreview({
  treeConfiguration,
  decorations,
  wishDecorations = [],
  topper,
  lighting,
  heightClassName = 'h-56',
  enableOrbitControls = false,
}) {
  const graphics = useMemo(() => getAdaptiveGraphicsProfile(), []);
  const combinedDecorations = useMemo(
    () => [...(decorations || []), ...(wishDecorations || [])],
    [decorations, wishDecorations]
  );
  const containerRef = useRef(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onMqChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onMqChange);

    const el = containerRef.current;
    if (!el) {
      return () => mq.removeEventListener?.('change', onMqChange);
    }

    // Mount Canvas only while near viewport to prevent WebGL context exhaustion on long lists
    const mountObserver = new IntersectionObserver(
      ([entry]) => setIsNearViewport(entry.isIntersecting),
      { rootMargin: '250px' }
    );
    const viewObserver = new IntersectionObserver(
      ([entry]) => setIsInView(entry.isIntersecting),
      { threshold: 0.02 }
    );
    mountObserver.observe(el);
    viewObserver.observe(el);
    return () => {
      mq.removeEventListener?.('change', onMqChange);
      mountObserver.disconnect();
      viewObserver.disconnect();
    };
  }, []);

  const hasDecorations = combinedDecorations.length > 0;
  const bulbCount = Math.min(108, graphics.maxFairyLights || 108);

  return (
    <div
      ref={containerRef}
      className={`relative ${heightClassName} w-full overflow-hidden bg-[#04120E]`}
    >
      <img
        src={cleanVillageBg}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-bottom opacity-30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(23,107,56,0.16),rgba(4,18,14,0.78)_80%)]"
      />
      {isNearViewport && (
        <Canvas
          frameloop={isInView ? 'always' : 'demand'}
          dpr={graphics.dpr}
          camera={{ position: [0, 2.45, 8.1], fov: 38, near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: graphics.antialias,
            powerPreference: 'high-performance',
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false);
          }}
        >
          <SharedPreviewCamera />
          <ambientLight intensity={0.78} color="#b8d8f8" />
          <hemisphereLight args={['#8ec2f0', '#d8e6f5', 0.85]} position={[0, 8, 0]} />
          <directionalLight position={[4.5, 7, 5.5]} intensity={2.2} color="#ffe4b5" />
          <directionalLight position={[-4.5, 4, 2]} intensity={0.9} color="#82bae8" />

          <PreviewErrorBoundary>
            <Suspense fallback={null}>
              <SharedTreeScene
                treeConfiguration={treeConfiguration}
                decorations={combinedDecorations}
                topper={topper}
                lighting={lighting}
                animateRotation={!reducedMotion}
                isInView={isInView}
                bulbCount={bulbCount}
              />
            </Suspense>
          </PreviewErrorBoundary>

          {enableOrbitControls && (
            <OrbitControls
              makeDefault
              enableDamping
              dampingFactor={0.06}
              enablePan={false}
              target={[0, 2.05, 0]}
              minDistance={4.2}
              maxDistance={10.5}
              minPolarAngle={0.25}
              maxPolarAngle={Math.PI / 2 - 0.05}
            />
          )}

          {lighting?.enabled && (
            <>
              <pointLight
                position={[0, 2.05, 1.85]}
                intensity={0.55}
                color={lighting.pointColor || lighting.color || '#FFD36A'}
                distance={6}
                decay={2}
              />
              <pointLight
                position={[-1.2, 2.75, -1.1]}
                intensity={0.3}
                color={lighting.pointColor || lighting.color || '#FFD36A'}
                distance={5.5}
                decay={2}
              />
            </>
          )}
        </Canvas>
      )}

      {!hasDecorations && (
        <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[#D6AD43]/25 bg-[#04120E]/80 px-3 py-1 text-[10px] tracking-wider text-[#F5D78E]/80">
          Ready for decorations
        </span>
      )}
    </div>
  );
}
