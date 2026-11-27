import { Suspense, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Sparkles, Users, X } from 'lucide-react';
import {
  PreviewErrorBoundary,
  PreviewTreeScene,
} from './LeaderboardTreePreview';

export default function LeaderboardTreeModal({ group, rank, onClose }) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  if (!group) return null;

  const light = group.lighting || {};

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tree-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#D6AD43]/45 bg-[#041815] shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#F7F3E9]/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6AD43] bg-[#0B291F] font-editorial text-lg font-bold text-[#D6AD43]">
              {rank}
            </span>
            <div>
              <h3
                id="tree-modal-title"
                className="font-editorial text-2xl font-semibold text-[#F7F3E9]"
              >
                {group.groupName}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#8BA399]">
                <span className="flex items-center gap-1 text-[#F7F3E9]/85">
                  <Users className="h-3 w-3 text-[#D6AD43]" />
                  {group.uniqueContributorCount} Friends Contributed
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-[#D6AD43]/75" />
                  {group.contributionCount} Decorations Added
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tree preview"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#061812] text-[#8BA399] transition-colors hover:border-[#D6AD43]/50 hover:text-[#F7F3E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive 3D Viewport */}
        <div className="relative h-[380px] w-full bg-[radial-gradient(circle_at_50%_45%,rgba(23,107,56,0.22),#031012_75%)] sm:h-[440px]">
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 2.5, 7.2], fov: 40, near: 0.1, far: 50 }}
            gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.8} color="#b8d8f8" />
            <hemisphereLight args={['#8ec2f0', '#d8e6f5', 0.88]} position={[0, 10, 0]} />
            <directionalLight
              position={[5, 8, 6]}
              intensity={2.3}
              color={light.keyColor || '#ffe4b5'}
            />
            <directionalLight
              position={[-5, 4.5, 2]}
              intensity={0.95}
              color={light.fillColor || '#82bae8'}
            />

            <PreviewErrorBoundary>
              <Suspense fallback={null}>
                <PreviewTreeScene groupConfig={group} animateRotation />
              </Suspense>
            </PreviewErrorBoundary>

            <ContactShadows
              position={[0, 0.002, 0]}
              opacity={0.45}
              scale={6}
              blur={2.2}
              far={4}
              resolution={256}
              color="#031018"
            />

            <OrbitControls
              makeDefault
              enableDamping
              dampingFactor={0.06}
              enablePan={false}
              target={[0, 2.05, 0]}
              minDistance={4.2}
              maxDistance={10.5}
              minPolarAngle={0.25}
              maxPolarAngle={Math.PI / 2 - 0.05}
            />
          </Canvas>

          <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/45 px-3 py-1 text-[10px] tracking-widest uppercase text-white/55 backdrop-blur-sm">
            Drag to rotate · Scroll to zoom
          </span>
        </div>
      </div>
    </div>
  );
}
