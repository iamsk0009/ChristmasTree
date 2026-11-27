import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Gently undulating snow-covered terrain, flat in the center
 * so the hero Christmas tree sits cleanly at y = 0.
 */
function SnowGround() {
  const geometry = useMemo(() => {
    const geo = new THREE.CircleGeometry(55, 72, 0, Math.PI * 2);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.sqrt(x * x + z * z);

      // Keep central 4.2-unit radius flat for clean tree contact shadows
      const blend = THREE.MathUtils.smoothstep(dist, 4.2, 16);
      const hill =
        (Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.85 +
          Math.sin(x * 0.06 + z * 0.08) * 1.1) *
        blend;

      pos.setY(i, hill - 0.005);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial
        color="#d7e3ee"
        roughness={0.9}
        metalness={0.02}
      />
    </mesh>
  );
}

/**
 * Instanced snowy pine forest ring in the mid-to-far background.
 */
function SnowyPineForest() {
  const foliageRef = useRef(null);
  const snowCapRef = useRef(null);

  const { foliageGeo, snowGeo, instances } = useMemo(() => {
    const fGeo = new THREE.ConeGeometry(0.85, 2.8, 7);
    fGeo.translate(0, 1.4, 0);

    const sGeo = new THREE.ConeGeometry(0.62, 1.45, 7);
    sGeo.translate(0, 2.15, 0);

    const rand = createSeededRandom(1225);
    const list = [];
    const count = 52;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.18;
      const radius = 14 + rand() * 15;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const s = 0.85 + rand() * 1.15;

      dummy.position.set(x, -0.1, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.9 + rand() * 0.35), s);
      dummy.updateMatrix();
      list.push(dummy.matrix.clone());
    }

    return { foliageGeo: fGeo, snowGeo: sGeo, instances: list };
  }, []);

  useEffect(() => {
    return () => {
      foliageGeo.dispose();
      snowGeo.dispose();
    };
  }, [foliageGeo, snowGeo]);

  useEffect(() => {
    if (!foliageRef.current || !snowCapRef.current) return;
    for (let i = 0; i < instances.length; i += 1) {
      foliageRef.current.setMatrixAt(i, instances[i]);
      snowCapRef.current.setMatrixAt(i, instances[i]);
    }
    foliageRef.current.instanceMatrix.needsUpdate = true;
    snowCapRef.current.instanceMatrix.needsUpdate = true;
  }, [instances]);

  return (
    <group name="snowy-pine-forest">
      <instancedMesh
        ref={foliageRef}
        args={[foliageGeo, undefined, instances.length]}
      >
        <meshStandardMaterial color="#122b22" roughness={0.92} />
      </instancedMesh>
      <instancedMesh
        ref={snowCapRef}
        args={[snowGeo, undefined, instances.length]}
      >
        <meshStandardMaterial color="#cfdceb" roughness={0.85} />
      </instancedMesh>
    </group>
  );
}

/**
 * Distant low-poly mountain silhouettes ringing the horizon.
 */
function DistantMountains() {
  const peakRef = useRef(null);

  const { geo, matrices } = useMemo(() => {
    const g = new THREE.ConeGeometry(8.5, 13, 5);
    g.translate(0, 5.5, 0);

    const rand = createSeededRandom(9001);
    const list = [];
    const count = 22;
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const radius = 36 + rand() * 10;
      dummy.position.set(
        Math.cos(angle) * radius,
        -1.2,
        Math.sin(angle) * radius
      );
      dummy.rotation.set(0, rand() * Math.PI, 0);
      const w = 0.8 + rand() * 0.9;
      const h = 0.7 + rand() * 1.1;
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      list.push(dummy.matrix.clone());
    }
    return { geo: g, matrices: list };
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

  useEffect(() => {
    if (!peakRef.current) return;
    for (let i = 0; i < matrices.length; i += 1) {
      peakRef.current.setMatrixAt(i, matrices[i]);
    }
    peakRef.current.instanceMatrix.needsUpdate = true;
  }, [matrices]);

  return (
    <instancedMesh ref={peakRef} args={[geo, undefined, matrices.length]}>
      <meshStandardMaterial color="#172c42" roughness={0.95} flatShading />
    </instancedMesh>
  );
}

/**
 * Warmly illuminated miniature Christmas cabins nestled near the tree line.
 */
function ChristmasCabins() {
  const cabins = useMemo(
    () => [
      { pos: [-11.5, 0, -10.5], rotY: 0.55, scale: 0.9 },
      { pos: [12.5, 0, -12.0], rotY: -0.7, scale: 0.85 },
      { pos: [-14.0, 0, 8.5], rotY: 2.1, scale: 0.8 },
    ],
    []
  );

  return (
    <group name="christmas-cabins">
      {cabins.map((c, idx) => (
        <group
          key={idx}
          position={c.pos}
          rotation={[0, c.rotY, 0]}
          scale={c.scale}
        >
          {/* Cabin body */}
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[1.5, 1.1, 1.2]} />
            <meshStandardMaterial color="#3d271a" roughness={0.9} />
          </mesh>
          {/* Snow-covered pitched roof */}
          <mesh position={[0, 1.38, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[1.28, 0.78, 4]} />
            <meshStandardMaterial color="#dce6f2" roughness={0.85} />
          </mesh>
          {/* Warm glowing front window */}
          <mesh position={[0.32, 0.58, 0.61]}>
            <planeGeometry args={[0.34, 0.34]} />
            <meshStandardMaterial
              color="#ffcf70"
              emissive="#ff9f2e"
              emissiveIntensity={2.4}
            />
          </mesh>
          {/* Warm glowing side window */}
          <mesh position={[-0.32, 0.58, 0.61]}>
            <planeGeometry args={[0.28, 0.34]} />
            <meshStandardMaterial
              color="#ffcf70"
              emissive="#ff9f2e"
              emissiveIntensity={2.1}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Twilight sky gradient dome so the background has soft atmospheric depth
 * from zenith to horizon while remaining 100% 3D rotatable.
 */
function TwilightSkyDome() {
  const skyGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(56, 32, 20);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const zenith = new THREE.Color('#07121e');
    const mid = new THREE.Color('#102438');
    const horizon = new THREE.Color('#1c364d');
    const temp = new THREE.Color();

    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const t = THREE.MathUtils.clamp((y + 6) / 52, 0, 1);
      if (t < 0.35) {
        temp.copy(horizon).lerp(mid, t / 0.35);
      } else {
        temp.copy(mid).lerp(zenith, (t - 0.35) / 0.65);
      }
      colors[i * 3] = temp.r;
      colors[i * 3 + 1] = temp.g;
      colors[i * 3 + 2] = temp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  useEffect(() => () => skyGeo.dispose(), [skyGeo]);

  return (
    <mesh geometry={skyGeo}>
      <meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} />
    </mesh>
  );
}

export default function WinterEnvironment() {
  return (
    <group name="winter-environment">
      <TwilightSkyDome />
      <SnowGround />
      <SnowyPineForest />
      <DistantMountains />
      <ChristmasCabins />
    </group>
  );
}
