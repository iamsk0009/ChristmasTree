import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAppSelector } from '../../app/hooks';
import { selectLightsConfig } from '../../features/ornaments/ornamentSlice';
import { LIGHT_STYLES } from '../../data/decorationCatalog';
import { getAdaptiveGraphicsProfile } from '../../utils/mobileGraphicsSettings';

const MAX_BULBS = getAdaptiveGraphicsProfile().maxFairyLights ?? 160;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function TreeFairyLights({
  treeHeight = 4.4,
  maxRadius = 1.48,
  lightPoints = null,
  widthScale = 1,
  lightsOverride = null,
}) {
  const reduxLights = useAppSelector(selectLightsConfig);
  const lights = useMemo(() => {
    if (!lightsOverride) return reduxLights;
    return {
      enabled: lightsOverride.enabled ?? true,
      style: lightsOverride.style ?? 'golden-glow',
      brightness: lightsOverride.brightness ?? 1.5,
      glowIntensity: lightsOverride.glowIntensity ?? 1,
      density: lightsOverride.density ?? 0.75,
      useCustomColor: Boolean(
        lightsOverride.color &&
          !LIGHT_STYLES.some((s) => s.id === lightsOverride.style)
      ),
      customColor: lightsOverride.color || '#FFF3D6',
    };
  }, [lightsOverride, reduxLights]);
  const meshRef = useRef(null);
  const socketRef = useRef(null);
  const haloRef = useRef(null);

  // Miniature physical Christmas LED bulb profile + socket cap + soft glow halo
  const bulbGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, -0.032),
      new THREE.Vector2(0.019, -0.03),
      new THREE.Vector2(0.027, -0.005),
      new THREE.Vector2(0.023, 0.021),
      new THREE.Vector2(0.01, 0.038),
      new THREE.Vector2(0.0, 0.044),
    ];
    const geo = new THREE.LatheGeometry(pts, 10);
    geo.computeVertexNormals();
    return geo;
  }, []);
  const socketGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.015, 0.018, 0.022, 6);
    geo.translate(0, -0.041, 0);
    return geo;
  }, []);
  const haloGeo = useMemo(() => new THREE.SphereGeometry(0.076, 6, 6), []);
  useEffect(() => {
    return () => {
      bulbGeo.dispose();
      socketGeo.dispose();
      haloGeo.dispose();
    };
  }, [bulbGeo, socketGeo, haloGeo]);

  const totalPoints =
    Array.isArray(lightPoints) && lightPoints.length > 0
      ? Math.min(MAX_BULBS, lightPoints.length)
      : MAX_BULBS;

  // Precompute bulb transforms around sampled foliage points (or fallback spiral)
  // Interleaved deterministically so changing Light Density thins bulbs evenly top-to-bottom
  const bulbMatrices = useMemo(() => {
    const rand = seededRand(12252026);
    const dummy = new THREE.Object3D();
    const ordered = [];
    const positions = [];
    const minY = 0.78;
    const maxY = Math.max(minY + 1, treeHeight - 0.25);
    const invW = 1 / Math.max(widthScale, 0.5);

    for (let i = 0; i < totalPoints; i += 1) {
      if (Array.isArray(lightPoints) && lightPoints[i]) {
        const [px, py, pz] = lightPoints[i];
        dummy.position.set(px, py, pz);
        const yaw = Math.atan2(px, pz);
        dummy.rotation.set(0.45, yaw, (rand() - 0.5) * 0.25);
      } else {
        const t = i / Math.max(1, totalPoints - 1);
        const y = THREE.MathUtils.lerp(maxY, minY, Math.sqrt(t));
        const angle = t * Math.PI * 2 * 9.5;
        const envR = Math.pow(1 - (y - minY) / (maxY - minY), 0.92) * maxRadius;
        const r = Math.max(0.12, envR * 0.7);
        const px = Math.cos(angle) * r;
        const pz = Math.sin(angle) * r;
        dummy.position.set(px, y, pz);
        dummy.rotation.set(0.45, Math.atan2(px, pz), (rand() - 0.5) * 0.25);
      }

      const s = 0.88 + rand() * 0.28;
      dummy.scale.set(s * invW, s, s * invW);
      dummy.updateMatrix();
      ordered.push(dummy.matrix.clone());
      positions.push([dummy.position.x, dummy.position.y, dummy.position.z]);
    }

    // Farthest-point greedy ordering: guarantees uniform 360-degree & top-to-bottom
    // coverage at 25%, 50%, 75%, and 100% density with zero large empty gaps
    const n = ordered.length;
    if (n <= 2) return ordered;
    const selected = [];
    const used = new Uint8Array(n);
    const minDistSq = new Float32Array(n).fill(Infinity);

    let curr = Math.floor(n * 0.35);
    for (let step = 0; step < n; step += 1) {
      selected.push(ordered[curr]);
      used[curr] = 1;
      const [cx, cy, cz] = positions[curr];

      let nextIdx = -1;
      let bestDist = -1;
      for (let j = 0; j < n; j += 1) {
        if (used[j]) continue;
        const [px, py, pz] = positions[j];
        const dSq = (px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2;
        if (dSq < minDistSq[j]) minDistSq[j] = dSq;
        if (minDistSq[j] > bestDist) {
          bestDist = minDistSq[j];
          nextIdx = j;
        }
      }
      if (nextIdx === -1) break;
      curr = nextIdx;
    }

    return selected;
  }, [treeHeight, maxRadius, lightPoints, totalPoints, widthScale]);

  const activeCount = Math.max(
    12,
    Math.min(totalPoints, Math.round(totalPoints * (lights.density ?? 0.75)))
  );

  const palette = useMemo(() => {
    if (lights.useCustomColor) return [lights.customColor];
    const found = LIGHT_STYLES.find((s) => s.id === lights.style);
    return found ? found.colors : ['#FFF3D6'];
  }, [lights.style, lights.useCustomColor, lights.customColor]);

  useEffect(() => {
    const mesh = meshRef.current;
    const socket = socketRef.current;
    const halo = haloRef.current;
    if (!mesh || !lights.enabled) return;

    const hadBulbColor = Boolean(mesh.instanceColor);
    const hadHaloColor = Boolean(halo?.instanceColor);
    const color = new THREE.Color();

    // Map brightness (0.3..2.0) across visible SDR range (0.28..1.0) so dimming/brightening is unmistakable
    const brightnessFactor = THREE.MathUtils.clamp(
      0.28 + ((lights.brightness ?? 1) - 0.3) * (0.72 / 1.7),
      0.25,
      1.0
    );

    for (let i = 0; i < activeCount; i += 1) {
      mesh.setMatrixAt(i, bulbMatrices[i]);
      color.set(palette[i % palette.length]);
      color.multiplyScalar(brightnessFactor);
      mesh.setColorAt(i, color);

      if (socket) {
        socket.setMatrixAt(i, bulbMatrices[i]);
      }

      if (halo) {
        halo.setMatrixAt(i, bulbMatrices[i]);
        halo.setColorAt(i, color);
      }
    }

    mesh.count = activeCount;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (!hadBulbColor && mesh.material) {
      mesh.material.needsUpdate = true;
    }

    if (socket) {
      socket.count = activeCount;
      socket.instanceMatrix.needsUpdate = true;
    }

    if (halo) {
      halo.count = activeCount;
      halo.instanceMatrix.needsUpdate = true;
      if (halo.instanceColor) halo.instanceColor.needsUpdate = true;
      if (!hadHaloColor && halo.material) {
        halo.material.needsUpdate = true;
      }
    }
  }, [
    bulbMatrices,
    activeCount,
    palette,
    lights.enabled,
    lights.brightness,
    lights.glowIntensity,
  ]);

  if (!lights.enabled) return null;

  const primaryLightColor = palette[0] || '#FFF3D6';
  const haloOpacity = THREE.MathUtils.clamp(
    ((lights.glowIntensity ?? 1.35) / 2.5) *
      0.38 *
      (0.5 + (lights.brightness ?? 1) * 0.35),
    0.04,
    0.42
  );

  return (
    <group name="tree-fairy-lights">
      {/* Dark-green miniature bulb sockets */}
      <instancedMesh
        ref={socketRef}
        args={[socketGeo, undefined, MAX_BULBS]}
        raycast={() => null}
      >
        <meshStandardMaterial color="#133524" roughness={0.6} metalness={0.2} />
      </instancedMesh>

      {/* Coloured miniature LED bulb cores */}
      <instancedMesh
        ref={meshRef}
        args={[bulbGeo, undefined, MAX_BULBS]}
        raycast={() => null}
      >
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>

      {/* Restrained additive glow halo controlled by Glow Intensity & Brightness */}
      <instancedMesh
        ref={haloRef}
        args={[haloGeo, undefined, MAX_BULBS]}
        raycast={() => null}
      >
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={haloOpacity}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Subtle accent point lights kept restrained so foliage stays naturally dark */}
      <pointLight
        position={[0, treeHeight * 0.62, 1.1]}
        intensity={0.22 * lights.brightness}
        color={primaryLightColor}
        distance={3.4}
        decay={2}
      />
      <pointLight
        position={[0, treeHeight * 0.32, -1.0]}
        intensity={0.15 * lights.brightness}
        color={palette[1 % palette.length] || primaryLightColor}
        distance={3.0}
        decay={2}
      />
    </group>
  );
}

export default memo(TreeFairyLights);
