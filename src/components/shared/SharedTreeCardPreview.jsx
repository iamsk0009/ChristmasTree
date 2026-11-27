import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  createBellGeometry,
  createCandyCaneGeometry,
  createStarGeometry,
} from '../canvas/ornamentGeometries';

const MODEL_PATH = '/models/christmas-tree/christmas-tree.glb';
const TARGET_TREE_HEIGHT = 4.3;
const BULB_COUNT = 108;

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

function SharedPreviewLights({ treeHeight, maxRadius, lighting }) {
  const meshRef = useRef(null);
  const bulbGeo = useMemo(() => new THREE.SphereGeometry(0.044, 6, 6), []);

  useEffect(() => () => bulbGeo.dispose(), [bulbGeo]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || !lighting?.enabled) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette =
      lighting.colors?.length > 0
        ? lighting.colors
        : [lighting.color || '#FFF3D6'];
    const minY = 0.68;
    const maxY = Math.max(minY + 1, treeHeight - 0.24);

    for (let i = 0; i < BULB_COUNT; i += 1) {
      const t = i / (BULB_COUNT - 1);
      const y = THREE.MathUtils.lerp(minY, maxY, Math.pow(t, 0.92));
      const angle = i * 2.3999632;
      const r = Math.max(0.14, Math.pow(1 - t, 0.82) * maxRadius * 0.95);

      dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.set(palette[i % palette.length]);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [treeHeight, maxRadius, lighting]);

  if (!lighting?.enabled) return null;

  return (
    <instancedMesh ref={meshRef} args={[bulbGeo, undefined, BULB_COUNT]}>
      <meshStandardMaterial
        color="#ffffff"
        emissive="#ffffff"
        emissiveIntensity={lighting.brightness ?? 1.5}
        toneMapped={false}
      />
    </instancedMesh>
  );
}

function SharedPreviewDecorations({ decorations }) {
  const geos = useMemo(
    () => ({
      star: createStarGeometry(5, 0.48, 0.21, 0.1),
      bell: createBellGeometry(),
      cane: createCandyCaneGeometry(),
    }),
    []
  );

  useEffect(() => {
    return () => {
      geos.star.dispose();
      geos.bell.dispose();
      geos.cane.dispose();
    };
  }, [geos]);

  if (!decorations || decorations.length === 0) return null;

  return (
    <group name="shared-tree-decorations">
      {decorations.map((dec) => {
        const shape = dec.decorationType || dec.type || 'bauble';
        const s = dec.scale ?? (shape === 'gift' ? 0.33 : 0.16);
        const pos = dec.position || [0, 1.5, 0.8];
        const rot = dec.rotation || [0, 0, 0];

        if (shape === 'gift') {
          return (
            <group
              key={dec.decorationId}
              position={pos}
              rotation={rot}
              scale={s}
            >
              <mesh position={[0, 0.4, 0]}>
                <boxGeometry args={[0.85, 0.8, 0.85]} />
                <meshStandardMaterial color={dec.color} roughness={0.45} />
              </mesh>
              <mesh position={[0, 0.41, 0]}>
                <boxGeometry args={[0.88, 0.82, 0.14]} />
                <meshStandardMaterial color="#D6AD43" metalness={0.65} roughness={0.28} />
              </mesh>
              <mesh position={[0, 0.41, 0]}>
                <boxGeometry args={[0.14, 0.82, 0.88]} />
                <meshStandardMaterial color="#D6AD43" metalness={0.65} roughness={0.28} />
              </mesh>
            </group>
          );
        }

        return (
          <group
            key={dec.decorationId}
            position={pos}
            rotation={rot}
            scale={s}
          >
            {shape === 'bauble' && (
              <mesh>
                <sphereGeometry args={[0.5, 14, 14]} />
                <meshStandardMaterial
                  color={dec.color}
                  metalness={0.75}
                  roughness={0.18}
                />
              </mesh>
            )}
            {shape === 'bell' && (
              <mesh geometry={geos.bell}>
                <meshStandardMaterial
                  color={dec.color}
                  metalness={0.85}
                  roughness={0.2}
                />
              </mesh>
            )}
            {shape === 'star' && (
              <mesh geometry={geos.star}>
                <meshStandardMaterial
                  color={dec.color}
                  metalness={0.78}
                  roughness={0.18}
                  emissive={dec.color}
                  emissiveIntensity={0.32}
                />
              </mesh>
            )}
            {shape === 'candycane' && (
              <mesh geometry={geos.cane}>
                <meshStandardMaterial color={dec.color} roughness={0.35} />
              </mesh>
            )}
            {shape === 'bow' && (
              <group>
                <mesh position={[-0.22, 0, 0]} rotation={[0, 0, 0.35]}>
                  <torusGeometry args={[0.2, 0.07, 8, 16]} />
                  <meshStandardMaterial color={dec.color} roughness={0.45} />
                </mesh>
                <mesh position={[0.22, 0, 0]} rotation={[0, 0, -0.35]}>
                  <torusGeometry args={[0.2, 0.07, 8, 16]} />
                  <meshStandardMaterial color={dec.color} roughness={0.45} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

function SharedPreviewTopper({ topper, crownY, widthScale }) {
  const starGeo = useMemo(() => createStarGeometry(5, 0.32, 0.14, 0.07), []);
  useEffect(() => () => starGeo.dispose(), [starGeo]);

  if (!topper || topper.type === 'none') return null;
  const invW = 1 / Math.max(widthScale, 0.5);
  const s = topper.scale || 1;

  return (
    <group
      position={[0, crownY + 0.15 * s, 0]}
      scale={[s * invW, s, s * invW]}
    >
      {topper.type === 'golden-bow' ? (
        <group>
          <mesh position={[-0.11, 0.04, 0]} rotation={[0, 0, 0.4]}>
            <torusGeometry args={[0.1, 0.032, 10, 20]} />
            <meshStandardMaterial
              color={topper.color}
              metalness={0.75}
              roughness={0.22}
              emissive={topper.color}
              emissiveIntensity={0.35}
            />
          </mesh>
          <mesh position={[0.11, 0.04, 0]} rotation={[0, 0, -0.4]}>
            <torusGeometry args={[0.1, 0.032, 10, 20]} />
            <meshStandardMaterial
              color={topper.color}
              metalness={0.75}
              roughness={0.22}
              emissive={topper.color}
              emissiveIntensity={0.35}
            />
          </mesh>
        </group>
      ) : (
        <mesh geometry={starGeo}>
          <meshStandardMaterial
            color={topper.color}
            metalness={0.85}
            roughness={0.16}
            emissive={topper.color}
            emissiveIntensity={0.62}
          />
        </mesh>
      )}
    </group>
  );
}

function SharedTreeScene({
  treeConfiguration,
  decorations,
  topper,
  lighting,
  animateRotation,
}) {
  const rotGroupRef = useRef(null);
  const { scene } = useGLTF(MODEL_PATH);

  const prepared = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.updateMatrixWorld(true);

    const clonedMaterials = [];
    const materialCloneCache = new Map();
    const trunkMeshes = [];

    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = srcMats.map((srcMat) => {
        if (!srcMat) return srcMat;
        if (!materialCloneCache.has(srcMat.uuid)) {
          const matClone = srcMat.clone();
          materialCloneCache.set(srcMat.uuid, matClone);
          clonedMaterials.push(matClone);

          if (matClone.name === 'Material.001') {
            if (treeConfiguration?.colorModified && matClone.color) {
              matClone.color.set(treeConfiguration.foliageColor);
            }
            attachSnowFrostShader(matClone, treeConfiguration?.frostAmount || 0);
          } else if (matClone.name === 'Material' && matClone.color) {
            matClone.color.set(treeConfiguration?.trunkColor || '#4E3524');
          }
        }
        return materialCloneCache.get(srcMat.uuid);
      });

      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
      if (
        obj.name === 'foglia 2.3462_Material_0' ||
        nextMats.some((m) => m?.name === 'Material')
      ) {
        trunkMeshes.push(obj);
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

    return {
      cloned,
      clonedMaterials,
      normalizeScale,
      offset,
      crownY,
      maxRadius,
    };
  }, [scene, treeConfiguration]);

  useEffect(() => {
    return () => {
      for (const mat of prepared.clonedMaterials) {
        mat.dispose?.();
      }
    };
  }, [prepared]);

  useFrame((_, delta) => {
    if (!animateRotation || !rotGroupRef.current) return;
    rotGroupRef.current.rotation.y += delta * 0.18;
  });

  const s = treeConfiguration?.scale || 1;
  const w = treeConfiguration?.widthScale || 1;

  return (
    <group ref={rotGroupRef} scale={[s * w, s, s * w]}>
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

      <SharedPreviewTopper
        topper={topper}
        crownY={prepared.crownY}
        widthScale={w}
      />
      <SharedPreviewLights
        treeHeight={prepared.crownY}
        maxRadius={prepared.maxRadius}
        lighting={lighting}
      />
      <SharedPreviewDecorations decorations={decorations} />
    </group>
  );
}

function SharedPreviewCamera() {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(0, 2.3, 6.9);
    camera.lookAt(0, 2.05, 0);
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
}) {
  const combinedDecorations = useMemo(
    () => [...(decorations || []), ...(wishDecorations || [])],
    [decorations, wishDecorations]
  );
  const containerRef = useRef(null);
  const [isInView, setIsInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsInView(true);
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hasDecorations = combinedDecorations.length > 0;

  return (
    <div
      ref={containerRef}
      className="relative h-56 w-full overflow-hidden bg-[radial-gradient(circle_at_50%_45%,rgba(23,107,56,0.18),#04120E_78%)]"
    >
      {isInView && (
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 2.3, 6.9], fov: 38, near: 0.1, far: 40 }}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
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
              />
            </Suspense>
          </PreviewErrorBoundary>

          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
            <circleGeometry args={[1.45, 24]} />
            <meshBasicMaterial color="#031018" transparent opacity={0.25} />
          </mesh>
        </Canvas>
      )}

      {!hasDecorations && (
        <span className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 rounded-full border border-[#D6AD43]/25 bg-[#061812]/85 px-2.5 py-0.5 text-[9.5px] text-[#8BA399] backdrop-blur-sm">
          Bare tree · 0 decorations yet
        </span>
      )}
    </div>
  );
}
