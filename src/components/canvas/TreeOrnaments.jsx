import { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectOrnamentItems,
  selectSelectedOrnamentId,
  selectOrnament,
} from '../../features/ornaments/ornamentSlice';
import {
  createBellGeometry,
  createCandyCaneGeometry,
  createCandyCaneStripeTexture,
  createStarGeometry,
} from './ornamentGeometries';

const _worldPos = new THREE.Vector3();

const OrnamentMesh = memo(function OrnamentMesh({
  item,
  isSelected,
  assets,
  onSelect,
  onStartDrag,
  onSelectWish,
  onObjectRef,
  interactive = true,
  widthScale = 1,
  showContributorLabel = false,
}) {
  const groupRef = useRef(null);
  const labelRef = useRef(null);
  const lastOpacityRef = useRef(null);
  const lastVisibleRef = useRef(null);
  const id = item.id || item.decorationId;
  const shape = item.shape || item.decorationType || 'bauble';
  const color = item.color || '#D92626';
  const metalness = item.metalness ?? (shape === 'gift' ? 0.15 : 0.45);
  const roughness = item.roughness ?? (shape === 'gift' ? 0.45 : 0.25);
  const scale = item.scale ?? 0.16;
  const position = item.position || [0, 1, 0];
  const rotation = item.rotation || [0, 0, 0];
  const s = scale;
  const invW = 1 / Math.max(widthScale, 0.5);
  const contributorLabel = item.contributorLabel || item.contributorName || null;
  const isWishOrnament = Boolean(item.wishId);
  const showActiveContributorLabel = Boolean(
    contributorLabel &&
      ((isWishOrnament && showContributorLabel) || (!isWishOrnament && isSelected))
  );
  const canClickWish = Boolean(isWishOrnament && onSelectWish);

  const setGroupRef = useCallback(
    (node) => {
      groupRef.current = node;
      onObjectRef?.(id, node);
    },
    [id, onObjectRef]
  );

  useFrame(({ camera }) => {
    const labelEl = labelRef.current;
    const grp = groupRef.current;
    if (!labelEl || !grp || !showActiveContributorLabel) return;

    grp.getWorldPosition(_worldPos);
    const radialLen = Math.hypot(_worldPos.x, _worldPos.z);
    let opacity = 1;
    if (radialLen >= 0.001) {
      const toCamX = camera.position.x - _worldPos.x;
      const toCamZ = camera.position.z - _worldPos.z;
      const toCamLen = Math.hypot(toCamX, toCamZ) || 1;
      const dot =
        (_worldPos.x / radialLen) * (toCamX / toCamLen) +
        (_worldPos.z / radialLen) * (toCamZ / toCamLen);

      // Smoothly fade out labels on the back side of the tree to prevent foliage bleed-through & overlap
      opacity = THREE.MathUtils.clamp((dot + 0.12) / 0.32, 0, 1);
    }

    const isVisible = opacity >= 0.02;
    if (lastVisibleRef.current !== isVisible) {
      lastVisibleRef.current = isVisible;
      labelEl.style.visibility = isVisible ? 'visible' : 'hidden';
    }

    if (
      lastOpacityRef.current === null ||
      Math.abs(opacity - lastOpacityRef.current) >= 0.03 ||
      (opacity === 0 && lastOpacityRef.current !== 0) ||
      (opacity === 1 && lastOpacityRef.current !== 1)
    ) {
      lastOpacityRef.current = opacity;
      labelEl.style.opacity = opacity.toFixed(2);
    }
  });

  useEffect(() => {
    return () => {
      if (canClickWish || interactive) {
        document.body.style.cursor = '';
      }
    };
  }, [canClickWish, interactive]);

  const handleSelectClick = (e) => {
    if (canClickWish) {
      e.stopPropagation();
      onSelectWish(item.wishId);
      return;
    }
    if (!interactive) return;
    e.stopPropagation();
    onSelect(id);
  };

  const handlePointerDown = (e) => {
    if (!interactive) return;
    e.stopPropagation();
    if (e.pointerType !== 'touch' && onStartDrag) {
      document.body.style.cursor = 'grabbing';
    }
    onSelect(id);
    onStartDrag?.(item, e);
  };

  const handlePointerOver = (e) => {
    if (e.pointerType === 'touch') return;
    if (canClickWish) {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
      return;
    }
    if (interactive) {
      e.stopPropagation();
      document.body.style.cursor = onStartDrag ? 'grab' : 'pointer';
    }
  };

  const handlePointerOut = (e) => {
    if (!canClickWish && !interactive) return;
    e.stopPropagation();
    document.body.style.cursor = '';
  };

  return (
    <group
      ref={setGroupRef}
      name={`ornament-${id}`}
      position={position}
      rotation={rotation}
      scale={[s * invW, s, s * invW]}
      onPointerDown={handlePointerDown}
      onClick={handleSelectClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Generous invisible hit volume so every ornament & gift shape is reliably clickable */}
      {(interactive || canClickWish) && (
        <mesh
          geometry={assets.hitSphereGeo}
          material={assets.hitMat}
          position={[0, shape === 'gift' ? 0.36 : 0, 0]}
          onPointerDown={handlePointerDown}
          onClick={handleSelectClick}
        />
      )}
      {isSelected && (
        <mesh
          geometry={assets.selectTorusGeo}
          material={assets.selectRingMat}
          position={[0, shape === 'gift' ? 0.04 : 0, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
      )}

      {showActiveContributorLabel && (
        <Html
          position={[
            0,
            shape === 'gift' ? -0.26 : isWishOrnament ? -0.96 : -0.78,
            0,
          ]}
          center
          distanceFactor={4.6}
          zIndexRange={[15, 0]}
        >
          <div
            ref={labelRef}
            className={
              isWishOrnament
                ? 'pointer-events-none inline-flex max-w-[88px] select-none items-center gap-1 rounded-full border border-[#E5C158]/55 bg-[#041A14]/65 px-2 py-[3px] text-[8.5px] font-medium leading-none tracking-wide text-[#FAF7F0] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_12px_rgba(0,0,0,0.38)] backdrop-blur-md transition-opacity duration-150 sm:max-w-[100px] sm:text-[9.5px]'
                : 'pointer-events-none max-w-[68px] select-none truncate rounded-full border border-[#FAF7F0]/14 bg-[#061E18]/86 px-[7px] py-[2.5px] text-[8.5px] font-normal leading-none tracking-wide text-[#FAF7F0]/95 shadow-sm transition-opacity duration-150 sm:max-w-[76px] sm:text-[9.5px]'
            }
          >
            {isWishOrnament && (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 text-[#F5D78E]"
              >
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            )}
            <span className="truncate">{contributorLabel}</span>
          </div>
        </Html>
      )}

      {shape === 'bauble' && (
        <group>
          {item.isWishKeepsake ? (
            <>
              {/* Reliable rich ruby-red glossy glass-like bauble with strong white highlights */}
              <mesh
                geometry={assets.baubleSphereGeo}
                material={assets.wishGlassMat}
              />
              {/* Subtle golden filigree equator & upper collar */}
              <mesh
                geometry={assets.wishGoldBandGeo}
                material={assets.wishGoldDetailMat}
                rotation={[Math.PI / 2, 0, 0]}
              />
              <mesh
                geometry={assets.wishUpperCollarGeo}
                material={assets.wishGoldDetailMat}
                position={[0, 0.43, 0]}
                rotation={[Math.PI / 2, 0, 0]}
              />
              <mesh
                geometry={assets.baubleCapGeo}
                material={assets.wishGoldDetailMat}
                position={[0, 0.5, 0]}
                scale={[1.24, 1.24, 1.24]}
              />
              <mesh
                geometry={assets.baubleRingGeo}
                material={assets.wishGoldDetailMat}
                position={[0, 0.64, 0]}
                scale={[1.28, 1.28, 1.28]}
              />
            </>
          ) : (
            <>
              <mesh
                geometry={assets.baubleSphereGeo}
                material={assets.getMaterial({
                  color,
                  metalness,
                  roughness,
                  envMapIntensity: 1.25,
                })}
              />
              <mesh
                geometry={assets.baubleCapGeo}
                material={assets.goldCapMat}
                position={[0, 0.49, 0]}
              />
              <mesh
                geometry={assets.baubleRingGeo}
                material={assets.goldRingMat}
                position={[0, 0.6, 0]}
              />
            </>
          )}
        </group>
      )}

      {shape === 'bell' && (
        <group>
          <mesh
            geometry={assets.bellGeo}
            material={assets.getMaterial({
              color,
              metalness,
              roughness,
              envMapIntensity: 1.2,
            })}
          />
          <mesh
            position={[0, 0.51, 0]}
            geometry={assets.bellRingGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
          />
          <mesh
            geometry={assets.bellClapperGeo}
            material={assets.goldCapMat}
            position={[0, -0.46, 0]}
          />
        </group>
      )}

      {shape === 'star' && (
        <group>
          <mesh
            geometry={assets.starGeo}
            material={assets.getMaterial({
              color,
              metalness,
              roughness,
              emissive: color,
              emissiveIntensity: 0.28,
              envMapIntensity: 1.3,
            })}
          />
          <mesh
            position={[0, 0.56, 0]}
            geometry={assets.starRingGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
          />
        </group>
      )}

      {shape === 'snowman' && (
        <group>
          {/* Body & Head */}
          <mesh
            geometry={assets.snowmanBodyGeo}
            material={assets.getMaterial({ color, roughness: 0.52, metalness: 0.04 })}
            position={[0, -0.22, 0]}
          />
          <mesh
            geometry={assets.snowmanHeadGeo}
            material={assets.getMaterial({ color, roughness: 0.52, metalness: 0.04 })}
            position={[0, 0.2, 0]}
          />
          {/* Red Scarf */}
          <mesh
            geometry={assets.snowmanScarfGeo}
            material={assets.crimsonMat}
            position={[0, 0.03, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          {/* Top Hat Brim & Crown */}
          <mesh
            geometry={assets.snowmanHatBrimGeo}
            material={assets.hatDarkMat}
            position={[0, 0.42, 0]}
          />
          <mesh
            geometry={assets.snowmanHatBandGeo}
            material={assets.crimsonMat}
            position={[0, 0.46, 0]}
          />
          <mesh
            geometry={assets.snowmanHatCrownGeo}
            material={assets.hatDarkMat}
            position={[0, 0.56, 0]}
          />
          {/* Eyes & Carrot Nose */}
          <mesh
            geometry={assets.snowmanEyeGeo}
            material={assets.coalMat}
            position={[-0.08, 0.25, 0.215]}
          />
          <mesh
            geometry={assets.snowmanEyeGeo}
            material={assets.coalMat}
            position={[0.08, 0.25, 0.215]}
          />
          <mesh
            geometry={assets.snowmanNoseGeo}
            material={assets.carrotMat}
            position={[0, 0.19, 0.28]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          {/* Belly Buttons */}
          <mesh
            geometry={assets.snowmanButtonGeo}
            material={assets.coalMat}
            position={[0, -0.14, 0.33]}
          />
          <mesh
            geometry={assets.snowmanButtonGeo}
            material={assets.coalMat}
            position={[0, -0.28, 0.32]}
          />
        </group>
      )}

      {shape === 'candycane' && (
        <group>
          <mesh
            geometry={assets.caneGeo}
            material={assets.caneBodyMat}
          />
          <mesh
            geometry={assets.caneCapGeo}
            material={assets.caneWhiteMat}
            position={[-0.14, -0.5, 0]}
          />
          <mesh
            geometry={assets.caneCapGeo}
            material={assets.caneRedMat}
            position={[0.26, 0.27, 0]}
          />
        </group>
      )}

      {shape === 'gift' && (
        <group position={[0, 0.4, 0]}>
          <mesh
            geometry={assets.giftBoxGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
            castShadow
            receiveShadow
          />
          {/* Crossed ribbon */}
          <mesh
            geometry={assets.giftRibbonXGeo}
            material={assets.giftRibbonMat}
            position={[0, 0.01, 0]}
          />
          <mesh
            geometry={assets.giftRibbonZGeo}
            material={assets.giftRibbonMat}
            position={[0, 0.01, 0]}
          />
          <mesh
            geometry={assets.giftBowGeo}
            material={assets.giftBowMat}
            position={[0, 0.46, 0]}
          />
        </group>
      )}

      {shape === 'bow' && (
        <group>
          {/* Pinched Left & Right Ribbon Loops */}
          <mesh
            geometry={assets.bowLoopGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
            position={[-0.25, 0.08, 0.02]}
            rotation={[0.16, 0.18, 0.34]}
            scale={[1.15, 0.86, 1.35]}
          />
          <mesh
            geometry={assets.bowLoopGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
            position={[0.25, 0.08, 0.02]}
            rotation={[0.16, -0.18, -0.34]}
            scale={[1.15, 0.86, 1.35]}
          />
          {/* Central Knot */}
          <mesh
            geometry={assets.bowKnotGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
            position={[0, 0.06, 0.04]}
            scale={[1.05, 0.95, 1.1]}
          />
          {/* Ribbon Tails */}
          <mesh
            geometry={assets.bowTailGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
            position={[-0.14, -0.24, 0.01]}
            rotation={[0.12, 0, 0.24]}
          />
          <mesh
            geometry={assets.bowTailGeo}
            material={assets.getMaterial({ color, metalness, roughness })}
            position={[0.14, -0.24, 0.01]}
            rotation={[0.12, 0, -0.24]}
          />
        </group>
      )}
    </group>
  );
});

function TreeOrnaments({
  itemsOverride = null,
  selectedIdOverride = null,
  onSelectOverride = null,
  onStartDrag = null,
  onSelectWish = null,
  onObjectRef = null,
  widthScale = 1,
  interactive = true,
  showContributorLabels = false,
}) {
  const dispatch = useAppDispatch();
  const reduxItems = useAppSelector(selectOrnamentItems);
  const reduxSelectedId = useAppSelector(selectSelectedOrnamentId);

  const items = itemsOverride ?? reduxItems;
  const selectedId = itemsOverride ? selectedIdOverride : reduxSelectedId;
  const handleSelect = onSelectOverride ?? ((id) => dispatch(selectOrnament(id)));

  const assets = useMemo(() => {
    const caneStripeMap = createCandyCaneStripeTexture();
    // Procedural studio reflection map so ruby-red glass & gold cap show crisp highlights
    // from every angle even without a scene-wide <Environment> cubemap.
    const envW = 64;
    const envH = 32;
    const envData = new Uint8Array(envW * envH * 4);
    for (let y = 0; y < envH; y += 1) {
      const v = y / (envH - 1);
      for (let x = 0; x < envW; x += 1) {
        const u = x / (envW - 1);
        const idx = (y * envW + x) * 4;
        // Deep emerald-night ambient base
        let r = 14;
        let g = 34;
        let b = 28;
        // Primary upper-left warm-white softbox highlight
        const d1 = Math.hypot((u - 0.25) * 1.4, (v - 0.72) * 1.8);
        if (d1 < 0.24) {
          const k = Math.pow(1 - d1 / 0.24, 1.6);
          r += 240 * k;
          g += 235 * k;
          b += 225 * k;
        }
        // Secondary right-side champagne-gold rim reflection
        const d2 = Math.hypot((u - 0.78) * 1.5, (v - 0.62) * 1.7);
        if (d2 < 0.22) {
          const k = Math.pow(1 - d2 / 0.22, 1.7);
          r += 235 * k;
          g += 205 * k;
          b += 145 * k;
        }
        // Subtle lower snow bounce
        if (v < 0.22) {
          const k = (0.22 - v) / 0.22;
          r += 55 * k;
          g += 75 * k;
          b += 85 * k;
        }
        envData[idx] = Math.min(255, Math.round(r));
        envData[idx + 1] = Math.min(255, Math.round(g));
        envData[idx + 2] = Math.min(255, Math.round(b));
        envData[idx + 3] = 255;
      }
    }
    const wishGlassEnvMap = new THREE.DataTexture(envData, envW, envH, THREE.RGBAFormat);
    wishGlassEnvMap.mapping = THREE.EquirectangularReflectionMapping;
    wishGlassEnvMap.colorSpace = THREE.SRGBColorSpace;
    wishGlassEnvMap.magFilter = THREE.LinearFilter;
    wishGlassEnvMap.minFilter = THREE.LinearFilter;
    wishGlassEnvMap.needsUpdate = true;

    const materialCache = new Map();
    const getMaterial = ({
      color,
      metalness = 0.45,
      roughness = 0.25,
      emissive = null,
      emissiveIntensity = 0,
      envMapIntensity = 1,
    }) => {
      const key = `${color}|${metalness}|${roughness}|${emissive ?? ''}|${emissiveIntensity}|${envMapIntensity}`;
      if (!materialCache.has(key)) {
        const params = {
          color,
          metalness,
          roughness,
          envMapIntensity,
        };
        if (emissive) {
          params.emissive = emissive;
          params.emissiveIntensity = emissiveIntensity;
        }
        materialCache.set(key, new THREE.MeshStandardMaterial(params));
      }
      return materialCache.get(key);
    };

    return {
      materialCache,
      getMaterial,
      wishGlassEnvMap,
      // Custom procedural geometries
      starGeo: createStarGeometry(5, 0.52, 0.23, 0.18),
      bellGeo: createBellGeometry(),
      caneGeo: createCandyCaneGeometry(),
      caneStripeMap,
      // Shared primitive geometries (eliminates per-instance geometry allocations)
      hitSphereGeo: new THREE.SphereGeometry(0.78, 10, 10),
      selectTorusGeo: new THREE.TorusGeometry(0.72, 0.04, 8, 28),
      baubleSphereGeo: new THREE.SphereGeometry(0.48, 28, 28),
      baubleCapGeo: new THREE.CylinderGeometry(0.11, 0.135, 0.12, 16),
      baubleRingGeo: new THREE.TorusGeometry(0.075, 0.02, 8, 18),
      wishGoldBandGeo: new THREE.TorusGeometry(0.484, 0.02, 8, 28),
      wishUpperCollarGeo: new THREE.TorusGeometry(0.22, 0.015, 8, 24),
      bellRingGeo: new THREE.TorusGeometry(0.08, 0.022, 8, 18),
      bellClapperGeo: new THREE.SphereGeometry(0.115, 14, 14),
      starRingGeo: new THREE.TorusGeometry(0.065, 0.018, 8, 16),
      snowmanBodyGeo: new THREE.SphereGeometry(0.35, 20, 20),
      snowmanHeadGeo: new THREE.SphereGeometry(0.25, 20, 20),
      snowmanScarfGeo: new THREE.TorusGeometry(0.215, 0.048, 10, 22),
      snowmanHatBrimGeo: new THREE.CylinderGeometry(0.23, 0.23, 0.035, 18),
      snowmanHatBandGeo: new THREE.CylinderGeometry(0.155, 0.155, 0.055, 18),
      snowmanHatCrownGeo: new THREE.CylinderGeometry(0.145, 0.15, 0.17, 18),
      snowmanEyeGeo: new THREE.SphereGeometry(0.03, 10, 10),
      snowmanNoseGeo: new THREE.ConeGeometry(0.042, 0.18, 12),
      snowmanButtonGeo: new THREE.SphereGeometry(0.032, 10, 10),
      caneCapGeo: new THREE.SphereGeometry(0.125, 12, 12),
      giftBoxGeo: new THREE.BoxGeometry(0.85, 0.8, 0.85),
      giftRibbonXGeo: new THREE.BoxGeometry(0.88, 0.82, 0.14),
      giftRibbonZGeo: new THREE.BoxGeometry(0.14, 0.82, 0.88),
      giftBowGeo: new THREE.TorusGeometry(0.14, 0.045, 8, 18),
      bowLoopGeo: new THREE.TorusGeometry(0.22, 0.08, 12, 24),
      bowKnotGeo: new THREE.SphereGeometry(0.125, 16, 16),
      bowTailGeo: new THREE.BoxGeometry(0.125, 0.46, 0.045),
      // Shared static materials
      hitMat: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      selectRingMat: new THREE.MeshBasicMaterial({ color: '#D6AD43' }),
      goldCapMat: new THREE.MeshStandardMaterial({ color: '#D6AD43', metalness: 0.85, roughness: 0.2 }),
      goldRingMat: new THREE.MeshStandardMaterial({ color: '#E6C35C', metalness: 0.88, roughness: 0.18 }),
      crimsonMat: new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.48 }),
      hatDarkMat: new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.6 }),
      coalMat: new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.4 }),
      carrotMat: new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.45 }),
      caneBodyMat: new THREE.MeshStandardMaterial({
        color: caneStripeMap ? '#FFFFFF' : '#EF4444',
        map: caneStripeMap || null,
        metalness: 0.12,
        roughness: 0.28,
      }),
      caneWhiteMat: new THREE.MeshStandardMaterial({ color: '#FAF7F0', metalness: 0.12, roughness: 0.28 }),
      caneRedMat: new THREE.MeshStandardMaterial({ color: '#DC2626', metalness: 0.12, roughness: 0.28 }),
      giftRibbonMat: new THREE.MeshStandardMaterial({ color: '#D6AD43', metalness: 0.6, roughness: 0.3 }),
      giftBowMat: new THREE.MeshStandardMaterial({ color: '#D6AD43', metalness: 0.7, roughness: 0.25 }),
      wishGlassMat: new THREE.MeshPhysicalMaterial({
        color: '#C81E2B',
        emissive: '#88131B',
        emissiveIntensity: 0.36,
        metalness: 0.14,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        specularIntensity: 1.0,
        specularColor: new THREE.Color('#FFFFFF'),
        sheen: 0.35,
        sheenRoughness: 0.22,
        sheenColor: new THREE.Color('#FDBA74'),
        ior: 1.6,
        reflectivity: 1.0,
        envMap: wishGlassEnvMap,
        envMapIntensity: 2.2,
      }),
      wishGoldDetailMat: new THREE.MeshStandardMaterial({
        color: '#F5D76E',
        emissive: '#8A6314',
        emissiveIntensity: 0.22,
        metalness: 0.9,
        roughness: 0.15,
        envMap: wishGlassEnvMap,
        envMapIntensity: 1.6,
      }),
    };
  }, []);

  useEffect(() => {
    return () => {
      assets.materialCache.forEach((mat) => mat.dispose());
      assets.materialCache.clear();
      Object.values(assets).forEach((val) => {
        if (val && typeof val.dispose === 'function') {
          val.dispose();
        }
      });
    };
  }, [assets]);

  return (
    <group name="tree-ornaments">
      {items.map((item) => {
        const key = item.id || item.decorationId;
        return (
          <OrnamentMesh
            key={key}
            item={item}
            isSelected={interactive && selectedId === key}
            assets={assets}
            onSelect={handleSelect}
            onStartDrag={onStartDrag}
            onSelectWish={onSelectWish}
            onObjectRef={onObjectRef}
            interactive={interactive}
            widthScale={widthScale}
            showContributorLabel={showContributorLabels}
          />
        );
      })}
    </group>
  );
}

export default memo(TreeOrnaments);
