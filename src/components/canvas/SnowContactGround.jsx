import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ContactShadows } from '@react-three/drei';

/**
 * Deterministic pseudo-random generator for reproducible snow textures.
 */
function createRng(seed = 1225) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildSnowTextures() {
  const rand = createRng(20261225);

  // 1. Layered snow color + wind-swept drift patterns (512x512)
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const cCtx = colorCanvas.getContext('2d');
  cCtx.fillStyle = '#d4e0ee';
  cCtx.fillRect(0, 0, 512, 512);

  // Broad wind-swept snow drifts with warm crest / cool trough variation
  for (let i = 0; i < 200; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rx = 52 + rand() * 110;
    const ry = 10 + rand() * 24;
    const angle = (rand() - 0.5) * 0.22;
    const isCrest = rand() > 0.44;
    cCtx.fillStyle = isCrest
      ? `rgba(250, 252, 255, ${(0.12 + rand() * 0.14).toFixed(3)})`
      : `rgba(154, 176, 204, ${(0.1 + rand() * 0.12).toFixed(3)})`;
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Medium snow ripples & micro-drifts
  for (let i = 0; i < 520; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rx = 14 + rand() * 34;
    const ry = 5 + rand() * 12;
    const angle = (rand() - 0.5) * 0.32;
    cCtx.fillStyle =
      rand() > 0.48
        ? `rgba(252, 253, 255, ${(0.08 + rand() * 0.1).toFixed(3)})`
        : `rgba(148, 170, 198, ${(0.08 + rand() * 0.09).toFixed(3)})`;
    cCtx.beginPath();
    cCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Fine crystalline snow specks
  for (let i = 0; i < 5200; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const size = 0.7 + rand() * 1.4;
    cCtx.fillStyle =
      rand() > 0.36 ? 'rgba(255,255,255,0.32)' : 'rgba(144,166,194,0.20)';
    cCtx.fillRect(x, y, size, size);
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(3.2, 3.2);
  colorMap.colorSpace = THREE.SRGBColorSpace;

  // 2. Tileable snow bump map + roughness map matching wind-swept ripples (512x512)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, 512, 512);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = 'rgb(218,218,218)';
  rCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 260; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rx = 36 + rand() * 78;
    const ry = 8 + rand() * 20;
    const angle = (rand() - 0.5) * 0.26;
    const isHigh = rand() > 0.5;
    const v = Math.floor(isHigh ? 158 + rand() * 38 : 78 + rand() * 28);
    bCtx.fillStyle = `rgba(${v},${v},${v},0.26)`;
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    bCtx.fill();

    // Crests catch a subtle frosty sheen; troughs remain matte
    const rv = Math.floor(isHigh ? 168 + rand() * 25 : 228 + rand() * 22);
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    rCtx.beginPath();
    rCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    rCtx.fill();
  }

  for (let i = 0; i < 4200; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const isGlint = rand() > 0.55;
    const v = isGlint ? 188 : 80;
    bCtx.fillStyle = `rgba(${v},${v},${v},0.26)`;
    bCtx.fillRect(x, y, 1.6, 1.6);

    if (isGlint && rand() > 0.6) {
      rCtx.fillStyle = 'rgba(115,115,115,0.45)';
      rCtx.fillRect(x, y, 1.4, 1.4);
    }
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 3.2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3.2, 3.2);

  // 3. Asymmetric alpha fade on 14x14 plane:
  // Keeps snow solid in the foreground/gift zone and dissolves seamlessly
  // before reaching the village houses in -Z.
  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = 512;
  alphaCanvas.height = 512;
  const aCtx = alphaCanvas.getContext('2d');
  const imgData = aCtx.createImageData(512, 512);
  const data = imgData.data;

  for (let py = 0; py < 512; py += 1) {
    const zNorm = (py / 511) * 2 - 1; // -1 = back (-Z), +1 = front (+Z)
    for (let px = 0; px < 512; px += 1) {
      const xNorm = (px / 511) * 2 - 1; // -1 = left, +1 = right

      const zShifted = zNorm > 0 ? zNorm * 0.74 : zNorm * 2.05;
      const xScaled = xNorm * 0.94;
      const organicJitter =
        0.042 * Math.sin(xNorm * 6.5 + zNorm * 3.8) +
        0.024 * Math.cos(xNorm * 11.5 - zNorm * 8.0);
      const dist = Math.hypot(xScaled, zShifted) + organicJitter;

      const t = Math.min(1, Math.max(0, (dist - 0.25) / (0.82 - 0.25)));
      const smooth = 1 - t * t * (3 - 2 * t);
      const val = Math.round(Math.pow(smooth, 1.45) * 255);

      const idx = (py * 512 + px) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(imgData, 0, 0);

  const alphaMap = new THREE.CanvasTexture(alphaCanvas);

  return { colorMap, bumpMap, roughnessMap, alphaMap };
}

/**
 * Builds a subtly undulating 14x14 snow geometry that stays flat (Y = 0)
 * in the central tree & gift placement zone so neither trunk nor gifts float/sink.
 */
function buildSnowGeometry() {
  const geo = new THREE.PlaneGeometry(14, 14, 48, 48);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);

    // Keep r <= 2.5m flat at Y = 0 for exact trunk and gift contact;
    // gently introduce subtle wind-swept dunes further out, fading at edges.
    const innerMask = THREE.MathUtils.smoothstep(r, 2.5, 4.2);
    const outerMask = 1 - THREE.MathUtils.smoothstep(r, 4.8, 6.8);
    const wave =
      Math.sin(x * 0.85 + z * 0.45) * 0.022 +
      Math.cos(x * 1.65 - z * 1.15) * 0.012;
    pos.setY(i, wave * innerMask * outerMask);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Injects world-space non-repeating snow micro-variation, warm/cool drift tinting,
 * and subtle crystalline sparkle into MeshStandardMaterial.
 */
function applySnowShader(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSnowWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vSnowWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSnowWorldPos;
        float snowHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float snowNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(snowHash(i + vec2(0.0, 0.0)), snowHash(i + vec2(1.0, 0.0)), u.x),
            mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Non-repeating world-space wind-swept drift modulation
        float driftA = snowNoise(vSnowWorldPos.xz * vec2(0.55, 1.35));
        float driftB = snowNoise(vSnowWorldPos.xz * vec2(1.9, 3.2) + 4.7);
        float driftMix = driftA * 0.65 + driftB * 0.35;
        vec3 coolShadowSnow = vec3(0.76, 0.83, 0.92);
        vec3 warmLitSnow = vec3(0.99, 0.98, 0.96);
        diffuseColor.rgb *= mix(coolShadowSnow, warmLitSnow, smoothstep(0.22, 0.82, driftMix));
        // Subtle crystalline micro-sparkle
        float glint = step(0.992, snowHash(floor(vSnowWorldPos.xz * 48.0)));
        diffuseColor.rgb += glint * vec3(0.14, 0.15, 0.17);`
      );
  };
  material.customProgramCacheKey = () => 'photoreal-snow-ground-v1';
}

function SnowContactGround({ studioInspection = false }) {
  const resourceLifecycleRef = useRef(0);
  const { colorMap, bumpMap, roughnessMap, alphaMap } = useMemo(
    () => buildSnowTextures(),
    []
  );
  const snowGeometry = useMemo(() => buildSnowGeometry(), []);

  useEffect(() => {
    // React StrictMode replays effect cleanup/setup while keeping this component
    // and its memoized resources mounted. Defer texture disposal so that replay
    // can cancel it before resources still in use are released.
    resourceLifecycleRef.current += 1;
    return () => {
      const cleanupVersion = ++resourceLifecycleRef.current;
      const disposeResources = () => {
        if (resourceLifecycleRef.current !== cleanupVersion) return;
        colorMap.dispose();
        bumpMap.dispose();
        roughnessMap.dispose();
        alphaMap.dispose();
        snowGeometry.dispose();
      };

      if (typeof queueMicrotask === 'function') {
        queueMicrotask(disposeResources);
      } else {
        Promise.resolve().then(disposeResources);
      }
    };
  }, [colorMap, bumpMap, roughnessMap, alphaMap, snowGeometry]);

  return (
    <group name="snow-contact-ground">
      {/* Continuous 3D snowy floor aligned immediately beneath Y = 0 */}
      <mesh
        geometry={snowGeometry}
        position={[0, -0.001, 0]}
        raycast={() => null}
      >
        <meshStandardMaterial
          map={colorMap}
          bumpMap={bumpMap}
          bumpScale={0.058}
          roughnessMap={roughnessMap}
          alphaMap={alphaMap}
          transparent
          depthWrite
          opacity={studioInspection ? 0.96 : 0.8}
          color={studioInspection ? '#ebe9e4' : '#cedbeb'}
          roughness={0.88}
          metalness={0.02}
          envMapIntensity={0.26}
          ref={(mat) => {
            if (mat && !mat.userData.snowApplied) {
              mat.userData.snowApplied = true;
              applySnowShader(mat);
              mat.needsUpdate = true;
            }
          }}
        />
      </mesh>

      {/* Soft blue-grey directional shadow receiver */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.0, 0]}
        receiveShadow
        raycast={() => null}
      >
        <planeGeometry args={[10, 10]} />
        <shadowMaterial
          transparent
          opacity={0.12}
          color="#243447"
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>

      {/* Soft blue-grey ContactShadows baked once (frames={1}) to avoid re-rendering 1.47M tree tris every frame */}
      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={studioInspection ? 0.3 : 0.36}
        scale={5.4}
        blur={2.5}
        far={3.5}
        frames={1}
        resolution={256}
        color={studioInspection ? '#2b2924' : '#1e293b'}
        raycast={() => null}
      />
    </group>
  );
}

export default memo(SnowContactGround);
