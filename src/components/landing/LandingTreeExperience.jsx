import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas } from '@react-three/fiber';
import {
  ContactShadows,
  OrbitControls,
  Sparkles,
  useGLTF,
  useProgress,
} from '@react-three/drei';
import * as THREE from 'three';
import { AlertTriangle, TreePine } from 'lucide-react';
import { getAdaptiveGraphicsProfile } from '../../utils/mobileGraphicsSettings';

const LANDING_MODEL_PATH = '/models/christmas-tree/landing-christmas-tree.glb';
const TARGET_TREE_HEIGHT = 4.6;

class TreeErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    this.props.onError?.(
      error?.message || 'Unable to load the 3D Christmas tree.'
    );
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function LandingTreeModel({ onReady, shadowsEnabled = true }) {
  const { scene } = useGLTF(LANDING_MODEL_PATH);

  const prepared = useMemo(() => {
    const cloned = scene.clone(true);
    cloned.updateMatrixWorld(true);

    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = shadowsEnabled;
      obj.receiveShadow = shadowsEnabled;
    });

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Normalize by actual vertical height (size.y = 9.66 in raw GLB)
    // so the tree fills ~40-45% of the hero without clipping topper or base.
    const normalizeScale = TARGET_TREE_HEIGHT / Math.max(size.y, 0.001);

    const offset = [
      -center.x * normalizeScale,
      -box.min.y * normalizeScale,
      -center.z * normalizeScale,
    ];

    return { cloned, normalizeScale, offset };
  }, [scene]);

  useEffect(() => {
    onReady?.();
  }, [onReady, prepared]);

  return (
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
  );
}

function LandingLighting({ shadowMapSize = [1024, 1024], shadowsEnabled = true }) {
  return (
    <>
      {/* Cool nighttime ambient fill */}
      <ambientLight intensity={0.62} color="#9ec4eb" />

      {/* Winter night sky + snow bounce hemisphere */}
      <hemisphereLight
        args={['#88bae8', '#d6e6f5', 0.85]}
        position={[0, 12, 0]}
      />

      {/* Warm golden key directional light */}
      <directionalLight
        position={[5.5, 9, 6.5]}
        intensity={2.35}
        color="#ffe2ad"
        castShadow={shadowsEnabled}
        shadow-mapSize={shadowMapSize}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />

      {/* Cool blue winter fill from left */}
      <directionalLight
        position={[-6, 5, 3]}
        intensity={0.95}
        color="#7db9ec"
      />

      {/* Subtle warm inner glow */}
      <pointLight
        position={[0, 1.9, 2.6]}
        intensity={0.95}
        color="#ffcf82"
        distance={8}
        decay={2}
      />

      {/* Subtle cool rim light from back-top */}
      <spotLight
        position={[-1.5, 8.5, -7]}
        intensity={1.4}
        color="#d4ebff"
        angle={0.6}
        penumbra={0.9}
        decay={1.5}
      />
    </>
  );
}

function LoadingOverlay({ isReady, error }) {
  const { progress } = useProgress();
  const pct = Math.min(100, Math.round(progress));

  if (error) {
    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center p-4">
        <div className="flex max-w-xs flex-col items-center gap-2 rounded-2xl border border-rose-400/30 bg-[#061812]/85 p-5 text-center backdrop-blur-md">
          <AlertTriangle className="h-5 w-5 text-rose-400" />
          <p className="text-xs font-medium text-[#F7F3E9]">
            3D Tree Unavailable
          </p>
          <p className="text-[11px] text-[#F7F3E9]/60">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center transition-opacity duration-500 ${
        isReady ? 'opacity-0' : 'opacity-100'
      }`}
      aria-hidden={isReady}
    >
      <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/75 px-6 py-4 backdrop-blur-md">
        <TreePine className="h-5 w-5 animate-pulse text-[#D6AD43]" />
        <p className="text-[10.5px] font-medium tracking-[0.18em] uppercase text-[#F7F3E9]/85">
          Loading 3D Tree · {pct}%
        </p>
        <div className="h-1 w-36 overflow-hidden rounded-full bg-[#F7F3E9]/10">
          <div
            className="h-full rounded-full bg-[#D6AD43] transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default function LandingTreeExperience() {
  const graphics = useMemo(() => getAdaptiveGraphicsProfile(), []);
  const [isReady, setIsReady] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const resumeTimerRef = useRef(null);
  const shadowsEnabled = Boolean(graphics.shadows);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  const handleInteractionStart = () => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    setIsInteracting(true);
  };

  const handleInteractionEnd = () => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = setTimeout(() => {
      setIsInteracting(false);
    }, 1500);
  };

  return (
    <div className="relative h-[410px] w-full sm:h-[480px] lg:h-full">
      <LoadingOverlay isReady={isReady} error={loadError} />

      <Canvas
        shadows={graphics.shadows}
        dpr={graphics.dpr}
        camera={{ position: [0, 3.45, 7.95], fov: 40, near: 0.1, far: 60 }}
        gl={{ alpha: true, antialias: graphics.antialias, powerPreference: 'high-performance' }}
      >
        <LandingLighting
          shadowMapSize={graphics.shadowMapSize}
          shadowsEnabled={shadowsEnabled}
        />

        <TreeErrorBoundary onError={(msg) => setLoadError(msg)}>
          <Suspense fallback={null}>
            <LandingTreeModel
              onReady={() => setIsReady(true)}
              shadowsEnabled={shadowsEnabled}
            />
          </Suspense>
        </TreeErrorBoundary>

        {graphics.sparklesCount > 0 && (
          <Sparkles
            count={graphics.sparklesCount}
            scale={[6, 4.8, 6]}
            position={[0, 2.3, 0]}
            size={1.4}
            speed={0.2}
            opacity={0.32}
            color="#e6f2ff"
          />
        )}

        {shadowsEnabled && (
          <>
            {/* Soft ground contact shadow blending into snowy foreground */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, -0.002, 0]}
              receiveShadow
            >
              <planeGeometry args={[14, 14]} />
              <shadowMaterial transparent opacity={0.2} color="#0c1d30" />
            </mesh>
            <ContactShadows
              position={[0, 0.002, 0]}
              opacity={0.58}
              scale={9.5}
              blur={2.0}
              far={5.0}
              resolution={512}
              color="#0a1929"
            />
          </>
        )}

        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.06}
          enablePan={false}
          autoRotate={!isInteracting && isReady}
          autoRotateSpeed={0.5}
          onStart={handleInteractionStart}
          onEnd={handleInteractionEnd}
          target={[0, 2.45, 0]}
          minDistance={4.5}
          maxDistance={12.5}
          minPolarAngle={0.28}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>
    </div>
  );
}
