import { memo, useEffect, useMemo } from 'react';
import { useAppSelector } from '../../app/hooks';
import { selectTopperState } from '../../features/topper/topperSlice';
import {
  createBellGeometry,
  createCrescentGeometry,
  createHeartGeometry,
  createStarGeometry,
} from './ornamentGeometries';

const TOPPER_DEFAULT_VISUAL_SCALE = {
  'golden-star': 0.75,
  'silver-star': 0.75,
  snowflake: 0.75,
  angel: 0.76,
  'golden-bow': 0.75,
  'red-velvet-bow': 0.75,
  'santa-hat': 0.78,
  heart: 0.76,
  'golden-bell': 0.88,
  'golden-moon': 0.88,
  'royal-crown': 1,
  reindeer: 1,
};

function TreeTopper({
  crownY,
  crownPos = null,
  widthScale = 1,
  topperOverride = null,
}) {
  const reduxTopper = useAppSelector(selectTopperState);
  const { type, color, scale, rotationY, glowIntensity } = topperOverride
    ? {
        type: topperOverride.type ?? 'golden-star',
        color: topperOverride.color ?? '#FACC15',
        scale: topperOverride.scale ?? 1,
        rotationY: topperOverride.rotationY ?? 0,
        glowIntensity: topperOverride.glowIntensity ?? 1,
      }
    : reduxTopper;

  // ~6% of tree height (4.4 * 0.06 ≈ 0.264 total height)
  const starGeo = useMemo(() => createStarGeometry(5, 0.145, 0.058, 0.042), []);
  const flakeGeo = useMemo(() => createStarGeometry(6, 0.145, 0.046, 0.028), []);
  const heartGeo = useMemo(() => createHeartGeometry(0.125, 0.036), []);
  const bellGeo = useMemo(() => createBellGeometry(), []);
  const moonGeo = useMemo(() => createCrescentGeometry(0.155, 0.044), []);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      flakeGeo.dispose();
      heartGeo.dispose();
      bellGeo.dispose();
      moonGeo.dispose();
    };
  }, [starGeo, flakeGeo, heartGeo, bellGeo, moonGeo]);

  if (type === 'none') return null;

  // Counter-scale X/Z so slim/wide tree proportions don't squash the topper
  const invW = 1 / Math.max(widthScale, 0.5);
  const s = scale * (TOPPER_DEFAULT_VISUAL_SCALE[type] ?? 1);
  const [cx, cy, cz] = Array.isArray(crownPos) ? crownPos : [0, crownY, 0];
  // Anchor directly at the upper central trunk/stem endpoint
  const mountY = cy;

  return (
    <group
      name="tree-topper"
      position={[cx, mountY, cz]}
      rotation={[0, rotationY, 0]}
      scale={[s * invW, s, s * invW]}
    >
      <pointLight
        intensity={0.22 * glowIntensity}
        color={color}
        distance={2.0}
        decay={2}
      />

      {(type === 'golden-star' || type === 'silver-star') && (
        <group position={[0, 0.088, 0]}>
          {/* Slender mounting stem connecting into the upper trunk endpoint */}
          <mesh position={[0, -0.088, 0]} castShadow>
            <cylinderGeometry args={[0.008, 0.014, 0.06, 10]} />
            <meshStandardMaterial
              color={color}
              metalness={0.82}
              roughness={0.2}
            />
          </mesh>

          {/* Upright 5-point star (1 point straight up, 2 lower points straddling tip) */}
          <mesh geometry={starGeo} rotation={[0, 0, Math.PI]} castShadow>
            <meshStandardMaterial
              color={color}
              metalness={type === 'silver-star' ? 0.94 : 0.78}
              roughness={type === 'silver-star' ? 0.12 : 0.22}
              emissive={color}
              emissiveIntensity={
                (type === 'silver-star' ? 0.18 : 0.22) * glowIntensity
              }
            />
          </mesh>
        </group>
      )}

      {type === 'snowflake' && (
        <group position={[0, 0.088, 0]}>
          <mesh position={[0, -0.088, 0]}>
            <cylinderGeometry args={[0.007, 0.013, 0.06, 10]} />
            <meshStandardMaterial color={color} metalness={0.78} roughness={0.18} />
          </mesh>
          <mesh geometry={flakeGeo} castShadow>
            <meshStandardMaterial
              color={color}
              metalness={0.75}
              roughness={0.16}
              emissive={color}
              emissiveIntensity={0.24 * glowIntensity}
            />
          </mesh>
          <mesh geometry={flakeGeo} rotation={[0, Math.PI / 6, 0]} scale={0.72}>
            <meshStandardMaterial
              color="#FFFFFF"
              metalness={0.65}
              roughness={0.14}
              emissive={color}
              emissiveIntensity={0.22 * glowIntensity}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[0.052, 0.006, 8, 24]} />
            <meshStandardMaterial
              color="#E0F2FE"
              metalness={0.85}
              roughness={0.12}
              emissive={color}
              emissiveIntensity={0.2 * glowIntensity}
            />
          </mesh>
          <mesh>
            <octahedronGeometry args={[0.032, 0]} />
            <meshStandardMaterial
              color="#FFFFFF"
              metalness={0.4}
              roughness={0.1}
              emissive={color}
              emissiveIntensity={0.3 * glowIntensity}
            />
          </mesh>
        </group>
      )}

      {type === 'angel' && (
        <group position={[0, 0.108, 0]} scale={0.72}>
          <mesh position={[0, 0.02, 0]} castShadow>
            <coneGeometry args={[0.14, 0.34, 20]} />
            <meshStandardMaterial
              color={color}
              metalness={0.48}
              roughness={0.32}
              emissive={color}
              emissiveIntensity={0.18 * glowIntensity}
            />
          </mesh>
          <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.078, 0.011, 8, 20]} />
            <meshStandardMaterial color="#D6AD43" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.24, 0]} castShadow>
            <sphereGeometry args={[0.064, 16, 16]} />
            <meshStandardMaterial color="#fde6c4" roughness={0.42} />
          </mesh>
          <mesh position={[0, 0.325, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.068, 0.012, 10, 24]} />
            <meshStandardMaterial
              color="#FACC15"
              metalness={0.85}
              roughness={0.15}
              emissive="#FACC15"
              emissiveIntensity={0.32 * glowIntensity}
            />
          </mesh>
          <mesh position={[-0.105, 0.14, -0.045]} rotation={[0.08, 0.32, 0.48]}>
            <boxGeometry args={[0.17, 0.095, 0.016]} />
            <meshStandardMaterial color="#F8FAFC" metalness={0.25} roughness={0.28} />
          </mesh>
          <mesh position={[0.105, 0.14, -0.045]} rotation={[0.08, -0.32, -0.48]}>
            <boxGeometry args={[0.17, 0.095, 0.016]} />
            <meshStandardMaterial color="#F8FAFC" metalness={0.25} roughness={0.28} />
          </mesh>
        </group>
      )}

      {type === 'golden-bow' && (
        <group position={[0, 0.135, 0]} scale={0.72}>
          <mesh position={[-0.115, 0.045, 0]} rotation={[0.15, 0, 0.38]}>
            <torusGeometry args={[0.105, 0.032, 12, 24]} />
            <meshStandardMaterial
              color={color}
              metalness={0.78}
              roughness={0.22}
              emissive={color}
              emissiveIntensity={0.2 * glowIntensity}
            />
          </mesh>
          <mesh position={[0.115, 0.045, 0]} rotation={[0.15, 0, -0.38]}>
            <torusGeometry args={[0.105, 0.032, 12, 24]} />
            <meshStandardMaterial
              color={color}
              metalness={0.78}
              roughness={0.22}
              emissive={color}
              emissiveIntensity={0.2 * glowIntensity}
            />
          </mesh>
          <mesh position={[0, 0.02, 0.01]}>
            <sphereGeometry args={[0.056, 14, 14]} />
            <meshStandardMaterial
              color={color}
              metalness={0.85}
              roughness={0.18}
              emissive={color}
              emissiveIntensity={0.18 * glowIntensity}
            />
          </mesh>
          <mesh position={[-0.065, -0.12, 0]} rotation={[0, 0, 0.24]}>
            <boxGeometry args={[0.048, 0.24, 0.016]} />
            <meshStandardMaterial color={color} metalness={0.72} roughness={0.26} />
          </mesh>
          <mesh position={[0.065, -0.12, 0]} rotation={[0, 0, -0.24]}>
            <boxGeometry args={[0.048, 0.24, 0.016]} />
            <meshStandardMaterial color={color} metalness={0.72} roughness={0.26} />
          </mesh>
        </group>
      )}

      {type === 'red-velvet-bow' && (
        <group position={[0, 0.12, 0]} scale={0.74}>
          <mesh position={[-0.115, 0.045, 0]} rotation={[0.15, 0, 0.38]}>
            <torusGeometry args={[0.105, 0.036, 12, 24]} />
            <meshStandardMaterial
              color={color}
              metalness={0.08}
              roughness={0.74}
              emissive={color}
              emissiveIntensity={0.14 * glowIntensity}
            />
          </mesh>
          <mesh position={[0.115, 0.045, 0]} rotation={[0.15, 0, -0.38]}>
            <torusGeometry args={[0.105, 0.036, 12, 24]} />
            <meshStandardMaterial
              color={color}
              metalness={0.08}
              roughness={0.74}
              emissive={color}
              emissiveIntensity={0.14 * glowIntensity}
            />
          </mesh>
          <mesh position={[0, 0.02, 0.01]}>
            <sphereGeometry args={[0.058, 14, 14]} />
            <meshStandardMaterial color={color} metalness={0.1} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.02, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.052, 0.008, 8, 20]} />
            <meshStandardMaterial color="#D6AD43" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[-0.065, -0.12, 0]} rotation={[0, 0, 0.24]}>
            <boxGeometry args={[0.052, 0.24, 0.016]} />
            <meshStandardMaterial color={color} metalness={0.08} roughness={0.75} />
          </mesh>
          <mesh position={[0.065, -0.12, 0]} rotation={[0, 0, -0.24]}>
            <boxGeometry args={[0.052, 0.24, 0.016]} />
            <meshStandardMaterial color={color} metalness={0.08} roughness={0.75} />
          </mesh>
        </group>
      )}

      {type === 'santa-hat' && (
        <group position={[0, 0.075, 0]}>
          {/* Fluffy white fur brim */}
          <mesh position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.09, 0.028, 12, 24]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.85} metalness={0.04} />
          </mesh>
          {/* Main crimson cone */}
          <mesh position={[0, 0.045, 0]} rotation={[0, 0, -0.12]} castShadow>
            <coneGeometry args={[0.092, 0.2, 20]} />
            <meshStandardMaterial
              color={color}
              roughness={0.68}
              metalness={0.08}
              emissive={color}
              emissiveIntensity={0.15 * glowIntensity}
            />
          </mesh>
          {/* Drooping tip */}
          <mesh position={[0.042, 0.125, 0]} rotation={[0, 0, -0.85]} castShadow>
            <coneGeometry args={[0.034, 0.095, 14]} />
            <meshStandardMaterial color={color} roughness={0.68} metalness={0.08} />
          </mesh>
          {/* White pom-pom */}
          <mesh position={[0.088, 0.105, 0]}>
            <sphereGeometry args={[0.032, 14, 14]} />
            <meshStandardMaterial
              color="#FFFFFF"
              roughness={0.85}
              emissive="#FFFFFF"
              emissiveIntensity={0.1 * glowIntensity}
            />
          </mesh>
        </group>
      )}

      {type === 'heart' && (
        <group position={[0, 0.1, 0]}>
          <mesh position={[0, -0.098, 0]}>
            <cylinderGeometry args={[0.008, 0.014, 0.065, 10]} />
            <meshStandardMaterial color="#D6AD43" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh geometry={heartGeo} castShadow>
            <meshStandardMaterial
              color={color}
              metalness={0.62}
              roughness={0.18}
              emissive={color}
              emissiveIntensity={0.25 * glowIntensity}
            />
          </mesh>
        </group>
      )}

      {type === 'royal-crown' && (
        <group position={[0, 0.065, 0]}>
          {/* Inner velvet cushion */}
          <mesh position={[0, 0.01, 0]}>
            <cylinderGeometry args={[0.072, 0.064, 0.065, 16]} />
            <meshStandardMaterial color="#7F1D1D" roughness={0.8} metalness={0.05} />
          </mesh>
          {/* Gold base rim */}
          <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.075, 0.015, 10, 24]} />
            <meshStandardMaterial color={color} metalness={0.9} roughness={0.16} />
          </mesh>
          {/* Gold crown band */}
          <mesh position={[0, 0.005, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.075, 0.065, 18, 1, true]} />
            <meshStandardMaterial
              color={color}
              metalness={0.9}
              roughness={0.16}
              emissive={color}
              emissiveIntensity={0.2 * glowIntensity}
            />
          </mesh>
          {/* 5 crown peaks & jewels */}
          {[0, 1, 2, 3, 4].map((idx) => {
            const ang = (idx * Math.PI * 2) / 5;
            const px = Math.sin(ang) * 0.086;
            const pz = Math.cos(ang) * 0.086;
            return (
              <group key={idx} position={[px, 0.06, pz]}>
                <mesh>
                  <coneGeometry args={[0.022, 0.058, 8]} />
                  <meshStandardMaterial
                    color={color}
                    metalness={0.92}
                    roughness={0.14}
                    emissive={color}
                    emissiveIntensity={0.24 * glowIntensity}
                  />
                </mesh>
                <mesh position={[0, 0.036, 0]}>
                  <sphereGeometry args={[0.012, 10, 10]} />
                  <meshStandardMaterial
                    color={idx % 2 === 0 ? '#DC2626' : '#10B981'}
                    metalness={0.4}
                    roughness={0.15}
                    emissive={idx % 2 === 0 ? '#DC2626' : '#10B981'}
                    emissiveIntensity={0.35 * glowIntensity}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {type === 'golden-bell' && (
        <group position={[0, 0.115, 0]}>
          <mesh position={[0, 0.115, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.024, 0.006, 8, 16]} />
            <meshStandardMaterial color={color} metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh geometry={bellGeo} scale={0.25} castShadow>
            <meshStandardMaterial
              color={color}
              metalness={0.88}
              roughness={0.18}
              emissive={color}
              emissiveIntensity={0.2 * glowIntensity}
            />
          </mesh>
          <mesh position={[0, -0.105, 0]}>
            <sphereGeometry args={[0.026, 12, 12]} />
            <meshStandardMaterial color="#B45309" metalness={0.82} roughness={0.25} />
          </mesh>
        </group>
      )}

      {type === 'golden-moon' && (
        <group position={[0, 0.115, 0]}>
          <mesh position={[0, -0.11, 0]} castShadow>
            <cylinderGeometry args={[0.009, 0.015, 0.07, 10]} />
            <meshStandardMaterial color={color} metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh geometry={moonGeo} castShadow>
            <meshStandardMaterial
              color={color}
              metalness={0.9}
              roughness={0.16}
              emissive={color}
              emissiveIntensity={0.22 * glowIntensity}
            />
          </mesh>
          <mesh
            geometry={starGeo}
            position={[0.068, 0.01, 0]}
            scale={0.26}
            rotation={[0, 0, Math.PI]}
          >
            <meshStandardMaterial
              color="#FEF08A"
              metalness={0.88}
              roughness={0.14}
              emissive="#FACC15"
              emissiveIntensity={0.34 * glowIntensity}
            />
          </mesh>
        </group>
      )}

      {type === 'reindeer' && (
        <group position={[0, 0.085, 0]}>
          {/* Gold collar base */}
          <mesh position={[0, -0.075, 0]}>
            <cylinderGeometry args={[0.032, 0.04, 0.025, 14]} />
            <meshStandardMaterial color="#D6AD43" metalness={0.85} roughness={0.2} />
          </mesh>
          {/* Neck & chest */}
          <mesh position={[0, -0.02, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.044, 0.1, 14]} />
            <meshStandardMaterial color={color} roughness={0.55} metalness={0.15} />
          </mesh>
          {/* Head */}
          <mesh position={[0, 0.05, 0.022]} rotation={[0.25, 0, 0]} castShadow>
            <sphereGeometry args={[0.044, 14, 14]} />
            <meshStandardMaterial color={color} roughness={0.55} metalness={0.15} />
          </mesh>
          {/* Snout */}
          <mesh position={[0, 0.04, 0.065]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.028, 0.045, 12]} />
            <meshStandardMaterial color={color} roughness={0.55} metalness={0.15} />
          </mesh>
          {/* Glowing crimson nose */}
          <mesh position={[0, 0.042, 0.09]}>
            <sphereGeometry args={[0.016, 12, 12]} />
            <meshStandardMaterial
              color="#EF4444"
              roughness={0.2}
              emissive="#EF4444"
              emissiveIntensity={0.45 * glowIntensity}
            />
          </mesh>
          {/* Golden Antlers */}
          {[-1, 1].map((side) => (
            <group
              key={side}
              position={[side * 0.028, 0.09, 0.01]}
              rotation={[0, 0, side * -0.35]}
            >
              <mesh position={[0, 0.045, 0]}>
                <cylinderGeometry args={[0.005, 0.008, 0.1, 8]} />
                <meshStandardMaterial
                  color="#E6C35C"
                  metalness={0.82}
                  roughness={0.22}
                  emissive="#D6AD43"
                  emissiveIntensity={0.18 * glowIntensity}
                />
              </mesh>
              <mesh position={[side * 0.018, 0.055, 0]} rotation={[0, 0, side * -0.6]}>
                <cylinderGeometry args={[0.004, 0.006, 0.045, 6]} />
                <meshStandardMaterial color="#E6C35C" metalness={0.82} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

export default memo(TreeTopper);
