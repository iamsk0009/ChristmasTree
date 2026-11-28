import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const _targetPos = new THREE.Vector3();
const _targetQuat = new THREE.Quaternion();

/**
 * Multi-ring champagne-gold floor placement reticle following real WebXR hit-test poses.
 */
export default function ARPlacementReticle({ hitPoseRef, visible = true }) {
  const groupRef = useRef(null);
  const pulseRingRef = useRef(null);

  const geometries = useMemo(
    () => ({
      outerRing: new THREE.RingGeometry(0.155, 0.185, 48),
      mainRing: new THREE.RingGeometry(0.105, 0.128, 48),
      innerRing: new THREE.RingGeometry(0.055, 0.068, 36),
      centerDot: new THREE.CircleGeometry(0.02, 24),
    }),
    []
  );

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  useFrame(({ clock }) => {
    const grp = groupRef.current;
    if (!grp) return;

    const pose = hitPoseRef?.current;
    if (!visible || !pose?.valid || !pose.position) {
      grp.visible = false;
      return;
    }

    grp.visible = true;
    _targetPos.set(pose.position[0], pose.position[1] + 0.002, pose.position[2]);
    grp.position.lerp(_targetPos, 0.35);

    if (pose.orientation) {
      _targetQuat.set(
        pose.orientation[0],
        pose.orientation[1],
        pose.orientation[2],
        pose.orientation[3]
      );
      grp.quaternion.slerp(_targetQuat, 0.35);
    }

    if (pulseRingRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 3.2) * 0.08;
      pulseRingRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group ref={groupRef} visible={false} name="ar-placement-reticle">
      <mesh
        ref={pulseRingRef}
        geometry={geometries.outerRing}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <meshBasicMaterial
          color="#D6AD43"
          transparent
          opacity={0.35}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometries.mainRing} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial
          color="#F5D78E"
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometries.innerRing} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial
          color="#FAF7F0"
          transparent
          opacity={0.55}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={geometries.centerDot} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial
          color="#FAF7F0"
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
