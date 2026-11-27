import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAppSelector } from '../../app/hooks';
import {
  selectBranchDensity,
  selectTreeColor,
} from '../../features/tree/treeSlice';

/**
 * Deterministic PRNG (Mulberry32) so procedural branch placement
 * stays stable across re-renders without random flicker.
 */
function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds a sculpted evergreen foliage spray/tuft geometry
 * (asymmetric, slightly flattened, organically perturbed frond)
 * rather than a simple primitive cone.
 */
function createFoliageTuftGeometry() {
  const geometry = new THREE.ConeGeometry(0.32, 0.78, 7, 4, false);
  // Shift so pivot sits near the inner stem attachment
  geometry.translate(0, 0.24, 0);

  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const h = (y + 0.15) / 0.78;
    const angle = Math.atan2(z, x);

    // Flatten slightly into a bough-like spray and add organic needle-cluster lobes
    const lobe = 1 + Math.sin(angle * 3.5 + h * 4.2) * 0.16;
    const droop = -Math.pow(Math.max(0, h), 1.6) * 0.045;

    pos.setXYZ(i, x * lobe * 1.12, y + droop, z * lobe * 0.82);
  }

  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Builds a thin tapered woody bough geometry for internal branch structure.
 */
function createWoodBoughGeometry() {
  const geometry = new THREE.CylinderGeometry(0.012, 0.036, 1, 6, 1);
  geometry.translate(0, 0.5, 0);
  return geometry;
}

/**
 * Generates procedural transform matrices and color-variation metadata
 * for woody boughs and layered foliage tufts.
 */
function generateTreeBranchData(branchDensity) {
  const rand = createSeededRandom(20261225);
  const foliageInstances = [];
  const woodInstances = [];

  const tierCount = Math.max(10, Math.round(14 * (0.78 + branchDensity * 0.22)));
  const minY = 0.72;
  const maxY = 4.18;
  const maxRadius = 1.68;

  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);

  for (let tier = 0; tier < tierCount; tier += 1) {
    const t = tier / (tierCount - 1); // 0 = bottom, 1 = top
    const tierY = THREE.MathUtils.lerp(minY, maxY, Math.pow(t, 0.94));

    // Natural evergreen taper with slight fullness in lower-mid section
    const envelope = Math.pow(1 - t, 0.82) * (1 + Math.sin(t * Math.PI) * 0.12);
    const tierRadius = Math.max(0.24, maxRadius * envelope);

    const baseBoughs = Math.round(THREE.MathUtils.lerp(10, 4, t) * branchDensity);
    const boughCount = Math.max(3, baseBoughs);
    const tierAngleOffset = tier * 0.61803398875 * Math.PI * 2;

    for (let b = 0; b < boughCount; b += 1) {
      const baseAngle =
        tierAngleOffset +
        (b / boughCount) * Math.PI * 2 +
        (rand() - 0.5) * 0.32;

      const boughLength = tierRadius * (0.86 + rand() * 0.28);
      const boughY = tierY + (rand() - 0.5) * 0.11;

      // Lower boughs droop slightly; upper boughs angle upward
      const elevation = THREE.MathUtils.lerp(-0.22, 0.42, t) + (rand() - 0.5) * 0.12;
      const dir = new THREE.Vector3(
        Math.cos(baseAngle) * Math.cos(elevation),
        Math.sin(elevation),
        Math.sin(baseAngle) * Math.cos(elevation)
      ).normalize();

      // Wood bough instance
      dummy.position.set(0, boughY, 0);
      dummy.quaternion.setFromUnitVectors(up, dir);
      dummy.scale.set(
        1 - t * 0.35,
        boughLength * 0.82,
        1 - t * 0.35
      );
      dummy.updateMatrix();
      woodInstances.push(dummy.matrix.clone());

      // Foliage tufts along the bough (inner, mid, outer + lateral sub-sprays)
      const tuftsAlongBough = t < 0.72 ? 3 : 2;
      for (let s = 0; s < tuftsAlongBough; s += 1) {
        const alongFrac = (s + 0.55) / tuftsAlongBough;
        const dist = boughLength * alongFrac;

        // Slight upward curl at outer tips
        const tipLift = Math.pow(alongFrac, 2) * 0.08;
        const pos = dir.clone().multiplyScalar(dist);
        pos.y += boughY + tipLift + (rand() - 0.5) * 0.05;

        const tuftDir = dir
          .clone()
          .add(
            new THREE.Vector3(
              (rand() - 0.5) * 0.26,
              0.18 + alongFrac * 0.16 + (rand() - 0.5) * 0.12,
              (rand() - 0.5) * 0.26
            )
          )
          .normalize();

        dummy.position.copy(pos);
        dummy.quaternion.setFromUnitVectors(up, tuftDir);
        dummy.rotateY(rand() * Math.PI * 2);

        const tuftScale =
          THREE.MathUtils.lerp(1.18, 0.52, t) *
          THREE.MathUtils.lerp(1.05, 0.78, alongFrac) *
          (0.88 + rand() * 0.26);

        dummy.scale.set(tuftScale * 1.1, tuftScale, tuftScale * 1.1);
        dummy.updateMatrix();

        // Shade factor: inner/lower tufts darker, outer/upper tufts slightly brighter
        const shadeDelta =
          (t - 0.45) * 0.045 +
          (alongFrac - 0.5) * 0.05 +
          (rand() - 0.5) * 0.055;

        foliageInstances.push({
          matrix: dummy.matrix.clone(),
          shadeDelta,
        });

        // Add lateral sub-sprays on lower/mid boughs for lush natural silhouette
        if (s > 0 && t < 0.8 && rand() > 0.22) {
          const sideSign = rand() > 0.5 ? 1 : -1;
          const sideVec = new THREE.Vector3(-dir.z, 0, dir.x)
            .normalize()
            .multiplyScalar(sideSign * 0.18 * (1 - t * 0.5));

          const subDir = tuftDir
            .clone()
            .add(sideVec.clone().multiplyScalar(1.4))
            .normalize();

          dummy.position.copy(pos).add(sideVec);
          dummy.quaternion.setFromUnitVectors(up, subDir);
          dummy.rotateY(rand() * Math.PI * 2);

          const subScale = tuftScale * (0.72 + rand() * 0.18);
          dummy.scale.set(subScale * 1.05, subScale * 0.92, subScale * 1.05);
          dummy.updateMatrix();

          foliageInstances.push({
            matrix: dummy.matrix.clone(),
            shadeDelta: shadeDelta + (rand() - 0.5) * 0.04,
          });
        }
      }
    }
  }

  // Crown spire tufts at the apex
  for (let c = 0; c < 4; c += 1) {
    const angle = (c / 4) * Math.PI * 2 + 0.3;
    const tilt = c === 0 ? 0.02 : 0.22;
    const crownDir = new THREE.Vector3(
      Math.cos(angle) * tilt,
      1,
      Math.sin(angle) * tilt
    ).normalize();

    dummy.position.set(
      Math.cos(angle) * (c === 0 ? 0 : 0.04),
      c === 0 ? 4.18 : 4.02,
      Math.sin(angle) * (c === 0 ? 0 : 0.04)
    );
    dummy.quaternion.setFromUnitVectors(up, crownDir);
    dummy.rotateY(angle);
    const crownScale = c === 0 ? 0.52 : 0.44;
    dummy.scale.set(crownScale * 0.85, crownScale * 1.15, crownScale * 0.85);
    dummy.updateMatrix();

    foliageInstances.push({
      matrix: dummy.matrix.clone(),
      shadeDelta: 0.04 + (rand() - 0.5) * 0.03,
    });
  }

  return { foliageInstances, woodInstances };
}

export default function TreeBranches() {
  const treeColor = useAppSelector(selectTreeColor);
  const branchDensity = useAppSelector(selectBranchDensity);

  const foliageMeshRef = useRef(null);
  const woodMeshRef = useRef(null);

  const foliageGeometry = useMemo(() => createFoliageTuftGeometry(), []);
  const woodGeometry = useMemo(() => createWoodBoughGeometry(), []);

  useEffect(() => {
    return () => {
      foliageGeometry.dispose();
      woodGeometry.dispose();
    };
  }, [foliageGeometry, woodGeometry]);

  const { foliageInstances, woodInstances } = useMemo(
    () => generateTreeBranchData(branchDensity),
    [branchDensity]
  );

  // Update instance matrices whenever density changes
  useEffect(() => {
    const foliageMesh = foliageMeshRef.current;
    if (foliageMesh) {
      for (let i = 0; i < foliageInstances.length; i += 1) {
        foliageMesh.setMatrixAt(i, foliageInstances[i].matrix);
      }
      foliageMesh.instanceMatrix.needsUpdate = true;
      foliageMesh.computeBoundingSphere();
    }

    const woodMesh = woodMeshRef.current;
    if (woodMesh) {
      for (let i = 0; i < woodInstances.length; i += 1) {
        woodMesh.setMatrixAt(i, woodInstances[i]);
      }
      woodMesh.instanceMatrix.needsUpdate = true;
      woodMesh.computeBoundingSphere();
    }
  }, [foliageInstances, woodInstances]);

  // Update per-instance green shades whenever color or density changes
  useEffect(() => {
    const foliageMesh = foliageMeshRef.current;
    if (!foliageMesh) return;

    const baseColor = new THREE.Color(treeColor);
    const hsl = { h: 0, s: 0, l: 0 };
    baseColor.getHSL(hsl);

    const instanceColor = new THREE.Color();
    for (let i = 0; i < foliageInstances.length; i += 1) {
      const delta = foliageInstances[i].shadeDelta;
      instanceColor.setHSL(
        THREE.MathUtils.clamp(hsl.h + delta * 0.18, 0, 1),
        THREE.MathUtils.clamp(hsl.s + delta * 0.25, 0.15, 0.95),
        THREE.MathUtils.clamp(hsl.l + delta, 0.06, 0.65)
      );
      foliageMesh.setColorAt(i, instanceColor);
    }

    if (foliageMesh.instanceColor) {
      foliageMesh.instanceColor.needsUpdate = true;
    }
  }, [treeColor, foliageInstances]);

  return (
    <group name="tree-branches">
      <instancedMesh
        key={`wood-${woodInstances.length}`}
        ref={woodMeshRef}
        args={[woodGeometry, undefined, woodInstances.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#4a3222"
          roughness={0.9}
          metalness={0.02}
        />
      </instancedMesh>

      <instancedMesh
        key={`foliage-${foliageInstances.length}`}
        ref={foliageMeshRef}
        args={[foliageGeometry, undefined, foliageInstances.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.82}
          metalness={0.03}
          flatShading={false}
        />
      </instancedMesh>
    </group>
  );
}
