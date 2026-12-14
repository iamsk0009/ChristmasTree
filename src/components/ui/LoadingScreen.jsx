import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { AlertTriangle, RotateCw, TreePine } from 'lucide-react';
import christmasVillageBg from '../../assets/backgrounds/christmas-village-2.webp';

const SPARKLES = [
  { top: '12%', left: '48%', size: 4, delay: '0s', duration: '2.2s' },
  { top: '20%', left: '34%', size: 3, delay: '0.4s', duration: '2.6s' },
  { top: '23%', left: '63%', size: 3.5, delay: '0.8s', duration: '2.4s' },
  { top: '38%', left: '25%', size: 3, delay: '1.1s', duration: '2.8s' },
  { top: '42%', left: '74%', size: 4, delay: '0.3s', duration: '2.3s' },
  { top: '58%', left: '28%', size: 3.5, delay: '0.9s', duration: '2.5s' },
  { top: '62%', left: '71%', size: 3, delay: '1.4s', duration: '2.7s' },
  { top: '74%', left: '42%', size: 2.5, delay: '0.6s', duration: '2.9s' },
  { top: '76%', left: '58%', size: 3, delay: '1.2s', duration: '2.1s' },
];

export default function LoadingScreen({ isReady, error }) {
  const { progress } = useProgress();
  const targetPct = isReady
    ? 100
    : Math.min(99, Math.max(0, Math.round(progress)));

  const [displayPct, setDisplayPct] = useState(0);
  const [shouldFadeOut, setShouldFadeOut] = useState(false);

  // Smoothly animate percentage toward actual GLB/scene readiness without reaching 100% early
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplayPct(targetPct);
      return undefined;
    }

    let frameId = null;
    const step = () => {
      setDisplayPct((prev) => {
        if (prev === targetPct) return prev;
        const diff = targetPct - prev;
        if (Math.abs(diff) <= 1) return targetPct;
        const delta = Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * 0.18));
        return prev + delta;
      });
      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [targetPct]);

  // Brief completion hold at 100% before fading out to reveal the loaded scene
  useEffect(() => {
    if (!isReady) {
      setShouldFadeOut(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setShouldFadeOut(true);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [isReady]);

  if (error) {
    return (
      <div
        role="alert"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#041510] p-6 text-center"
      >
        <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-rose-500/35 bg-[#081F18]/95 p-7 shadow-2xl backdrop-blur-xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-950/60 ring-1 ring-rose-500/40">
            <AlertTriangle className="h-6 w-6 text-rose-400" />
          </div>
          <h2 className="font-editorial text-lg font-semibold tracking-wide text-[#F7F3E9]">
            Unable to Load Tree Model
          </h2>
          <p className="text-xs leading-relaxed text-[#F7F3E9]/65">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/45 bg-[#D6AD43]/15 px-4 py-2 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#D6AD43]/25"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Reload Experience</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!isReady}
      aria-hidden={shouldFadeOut}
      className={`fixed inset-0 z-[70] flex min-h-dvh flex-col items-center justify-center overflow-x-hidden overflow-y-auto bg-[#03120D] px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] transition-opacity duration-700 ease-out sm:px-8 ${
        shouldFadeOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Opaque Deep Emerald Snowy-Village Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat opacity-25"
        style={{ backgroundImage: `url(${christmasVillageBg})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(8, 38, 26, 0.72) 0%, rgba(4, 20, 14, 0.92) 52%, rgba(2, 12, 9, 0.98) 100%)',
        }}
      />

      {/* Subtle Ambient Bokeh & Emerald Halo */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="ct-loader-ambient absolute left-1/2 top-[42%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D6AD43]/12 blur-3xl sm:h-80 sm:w-80 lg:h-[26rem] lg:w-[26rem]" />
        <div className="absolute -left-16 top-16 h-36 w-36 rounded-full bg-[#D6AD43]/8 blur-3xl sm:h-48 sm:w-48" />
        <div className="absolute -right-12 top-24 h-32 w-32 rounded-full bg-[#E6C35C]/7 blur-3xl sm:h-44 sm:w-44" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#020B08] via-[#041510]/65 to-transparent sm:h-40" />
      </div>

      {/* Centered Festive & Magical Showcase */}
      <div className="relative z-10 flex w-full max-w-xs flex-col items-center sm:max-w-sm lg:max-w-md">
        {/* Star + Sparkle Swirl + Tree Emblem */}
        <div className="relative mb-5 flex h-40 w-52 items-center justify-center sm:mb-6 sm:h-48 sm:w-64 lg:h-52 lg:w-72 [@media(max-height:480px)]:mb-3 [@media(max-height:480px)]:h-28 [@media(max-height:480px)]:w-44">
          {/* Decorative Golden Sparkle Trail SVG */}
          <svg
            viewBox="0 0 240 180"
            fill="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="ctTrailGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF2B2" stopOpacity="0.9" />
                <stop offset="55%" stopColor="#D6AD43" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#D6AD43" stopOpacity="0.05" />
              </linearGradient>
            </defs>
            <path
              d="M120 26 C 78 46, 54 88, 92 122 C 130 154, 194 128, 174 86 C 160 58, 114 66, 98 92"
              stroke="url(#ctTrailGrad)"
              strokeWidth="1.4"
              strokeDasharray="3 5"
              strokeLinecap="round"
            />
          </svg>

          {/* Twinkling Golden Sparkles */}
          {SPARKLES.map((sp, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="ct-loader-sparkle pointer-events-none absolute rounded-full bg-[#FFE89E] shadow-[0_0_8px_rgba(255,232,158,0.85)]"
              style={{
                top: sp.top,
                left: sp.left,
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                animationDelay: sp.delay,
                animationDuration: sp.duration,
              }}
            />
          ))}

          {/* Glowing Top Christmas Star */}
          <div className="ct-loader-star-glow absolute top-1 left-1/2 -translate-x-1/2">
            <svg
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="h-8 w-8 drop-shadow-[0_0_12px_rgba(255,224,130,0.85)] sm:h-9 sm:w-9 lg:h-10 lg:w-10 [@media(max-height:480px)]:h-6 [@media(max-height:480px)]:w-6"
            >
              <path
                d="M18 3L21.6 12.6L31.8 13.2L23.9 19.6L26.5 29.5L18 23.9L9.5 29.5L12.1 19.6L4.2 13.2L14.4 12.6L18 3Z"
                fill="url(#ctStarFill)"
              />
              <defs>
                <linearGradient id="ctStarFill" x1="18" y1="3" x2="18" y2="30" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFF7CC" />
                  <stop offset="0.55" stopColor="#F5D78E" />
                  <stop offset="1" stopColor="#C9972C" />
                </linearGradient>
              </defs>
            </svg>
          </div>

          {/* Center Tree Badge */}
          <div className="relative mt-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D6AD43]/45 bg-[#082218]/90 shadow-[0_0_32px_rgba(214,173,67,0.22)] ring-1 ring-[#D6AD43]/20 backdrop-blur-md sm:h-20 sm:w-20 lg:h-[88px] lg:w-[88px] [@media(max-height:480px)]:mt-4 [@media(max-height:480px)]:h-12 [@media(max-height:480px)]:w-12 [@media(max-height:480px)]:rounded-xl">
            <TreePine className="h-8 w-8 text-[#E6C35C] drop-shadow-[0_0_10px_rgba(230,195,92,0.5)] sm:h-10 sm:w-10 lg:h-11 lg:w-11 [@media(max-height:480px)]:h-6 [@media(max-height:480px)]:w-6" />
          </div>
        </div>

        {/* Title & Live Percentage */}
        <div className="mb-4 text-center [@media(max-height:480px)]:mb-2.5">
          <p className="font-editorial text-sm font-semibold tracking-[0.24em] uppercase text-[#FAF7F0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] sm:text-base sm:tracking-[0.26em] lg:text-lg">
            Christmas Tree Creator
          </p>
          <p className="mt-1.5 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#F5D78E] tabular-nums drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)] sm:text-xs sm:tracking-[0.2em]">
            Loading your tree · {displayPct}%
          </p>
        </div>

        {/* Glowing Golden Progress Bar */}
        <div
          role="progressbar"
          aria-valuenow={displayPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="relative h-2.5 w-60 max-w-[84vw] overflow-visible rounded-full border border-[#D6AD43]/30 bg-[#04140F]/90 p-[1px] shadow-[0_0_18px_rgba(214,173,67,0.12)] sm:w-72 lg:w-80"
        >
          <div className="relative h-full w-full overflow-hidden rounded-full">
            <div
              className="relative h-full rounded-full bg-gradient-to-r from-[#B8891E] via-[#E6C35C] to-[#FFF2B2] shadow-[0_0_14px_rgba(230,195,92,0.7)] transition-[width] duration-200 ease-out"
              style={{ width: `${displayPct}%` }}
            >
              <span
                aria-hidden="true"
                className="ct-loader-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent"
              />
            </div>
          </div>

          {/* Leading Star Highlight */}
          {displayPct > 3 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-200 ease-out"
              style={{ left: `${displayPct}%` }}
            >
              <span className="block h-3 w-3 rotate-45 rounded-[2px] bg-[#FFF5CC] shadow-[0_0_12px_#FFE89E]" />
            </span>
          )}
        </div>

        {/* Delicate Holly & Gold Divider */}
        <div className="mt-6 flex items-center gap-3 opacity-85" aria-hidden="true">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#D6AD43]/45" />
          <svg width="26" height="16" viewBox="0 0 26 16" fill="none">
            <path
              d="M13 8C10 5 6 4 3 6C5 9 8 11 13 8Z"
              fill="#1E6B43"
              stroke="#4ADE80"
              strokeOpacity="0.25"
              strokeWidth="0.6"
            />
            <path
              d="M13 8C16 5 20 4 23 6C21 9 18 11 13 8Z"
              fill="#1E6B43"
              stroke="#4ADE80"
              strokeOpacity="0.25"
              strokeWidth="0.6"
            />
            <circle cx="11.5" cy="9.2" r="1.6" fill="#DC2626" />
            <circle cx="14.5" cy="9.2" r="1.6" fill="#DC2626" />
            <circle cx="13" cy="7.3" r="1.6" fill="#EF4444" />
          </svg>
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#D6AD43]/45" />
        </div>
      </div>
    </div>
  );
}
