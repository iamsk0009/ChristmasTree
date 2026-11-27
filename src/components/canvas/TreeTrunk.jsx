import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useAppSelector } from '../../app/hooks';
import { selectShowTrunk } from '../../features/tree/treeSlice';

/**
 * Generates an organic tapered trunk geometry with subtle root flare
 * and bark-like surface irregularity.
 */
function createProceduralTrunkGeometry() {
  const height = 3.85;
  const radialSegments = 18;
  const heightSegments = 20;

  const geometry = new THREE.CylinderGeometry(
    0.045,
    0.2,
    height,
    radialSegments,
    heightSegments,
    false
  );

  // Shift pivot to base (y = 0)
  geometry.translate(0, height / 2, 0);

  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const t = y / height;
    const angle = Math.atan2(z, x);

    // Subtle root flare near the base
    const flare = t < 0.16 ? Math.pow(1 - t / 0.16, 2) * 0.38 : 0;
    // Organic bark fluting
    const barkWave =
      Math.sin(angle * 5 + y * 2.2) * 0.045 +
      Math.cos(angle * 3 - y * 3.7) * 0.025;
    const radialScale = 1 + flare + barkWave * (1 - t * 0.5);

    // Slight natural lean/curvature
    const bendX = Math.sin(t * Math.PI) * 0.025;
    const bendZ = Math.cos(t * Math.PI * 0.8) * 0.015;

    pos.setXYZ(i, x * radialScale + bendX, y, z * radialScale + bendZ);
  }

  geometry.computeVertexNormals();
  return geometry;
}

export default function TreeTrunk() {
  const showTrunk = useAppSelector(selectShowTrunk);

  const trunkGeometry = useMemo(() => createProceduralTrunkGeometry(), []);

  useEffect(() => {
    return () => {
      trunkGeometry.dispose();
    };
  }, [trunkGeometry]);

  return (
    <mesh
      name="tree-trunk"
      geometry={trunkGeometry}
      visible={showTrunk}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        color="#4e3524"
        roughness={0.92}
        metalness={0.02}
      />
    </mesh>
  );
}
