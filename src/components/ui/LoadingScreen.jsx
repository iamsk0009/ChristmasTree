import { useProgress } from '@react-three/drei';
import { AlertTriangle, TreePine } from 'lucide-react';

export default function LoadingScreen({ isReady, error }) {
  const { progress } = useProgress();
  const pct = Math.min(100, Math.round(progress));

  if (error) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0a1520] p-6 text-center">
        <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-red-900/40 bg-[#120a0a]/90 p-8 shadow-2xl backdrop-blur-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-900/20 ring-1 ring-red-800/40">
            <AlertTriangle className="h-6 w-6 text-red-400" />
          </div>
          <h2 className="text-sm font-semibold tracking-wide text-[#FAF7F0]">
            Unable to Load Tree Model
          </h2>
          <p className="text-xs text-[#FAF7F0]/50">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0a1520] transition-opacity duration-700 ${
        isReady ? 'opacity-0' : 'opacity-100'
      }`}
      aria-hidden={isReady}
    >
      {/* Radial glow behind tree icon */}
      <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#176B38]/10 blur-3xl" />

      <div className="relative flex flex-col items-center gap-5">
        {/* Icon */}
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C9A227]/20 bg-[#0d1f15]/80 shadow-xl ring-1 ring-[#176B38]/30 backdrop-blur-sm">
          <TreePine className="h-8 w-8 animate-pulse text-[#C9A227]" />
        </div>

        {/* Title */}
        <div className="text-center">
          <p className="text-xs font-medium tracking-[0.25em] uppercase text-[#FAF7F0]/70">
            Christmas Tree Creator
          </p>
          <p className="mt-1 text-[11px] tracking-[0.15em] text-[#FAF7F0]/30 uppercase">
            Loading your tree · {pct}%
          </p>
        </div>

        {/* Progress bar */}
        <div className="h-[2px] w-52 overflow-hidden rounded-full bg-[#FAF7F0]/8">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#C9A227]/70 to-[#C9A227] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <p className="text-[10px] tracking-widest text-[#FAF7F0]/25 uppercase">
          18.6 MB · GLB Model
        </p>
      </div>
    </div>
  );
}
