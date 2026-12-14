import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import cleanVillageBg from '../../assets/backgrounds/christmas-village-2.webp';

const SNOW_FLAKES = [
  { left: '8%', size: 3, duration: '11s', delay: '0s', opacity: 0.45 },
  { left: '19%', size: 2.5, duration: '14s', delay: '-4s', opacity: 0.35 },
  { left: '34%', size: 3.5, duration: '12s', delay: '-2s', opacity: 0.4 },
  { left: '52%', size: 2.5, duration: '15s', delay: '-6s', opacity: 0.32 },
  { left: '68%', size: 3, duration: '10.5s', delay: '-3s', opacity: 0.45 },
  { left: '81%', size: 3.5, duration: '13s', delay: '-7s', opacity: 0.38 },
  { left: '92%', size: 2.5, duration: '12.5s', delay: '-1.5s', opacity: 0.4 },
];

/**
 * Shared "Minimal Elegant" authentication layout matching the selected
 * Christmas Tree Creator visual identity: snowy village backdrop, centered
 * deep-emerald card, decorative gold arched frame, snow-dusted pine accents,
 * and warm lantern glow.
 */
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-x-hidden bg-[#041418] px-4 py-8 text-[#F7F3E9] sm:px-6 sm:py-10">
      {/* Snowy Alpine village background */}
      <img
        src={cleanVillageBg}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none fixed inset-0 h-full w-full select-none object-cover object-center opacity-30 blur-[2px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(14,56,43,0.45),rgba(3,16,18,0.92)_78%)]"
      />

      {/* Subtle ambient snowfall (auto-disabled under prefers-reduced-motion) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {SNOW_FLAKES.map((flake, idx) => (
          <span
            key={idx}
            className="auth-snow-dot absolute -top-3 rounded-full bg-[#F7F3E9]/85"
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
            }}
          />
        ))}
      </div>

      {/* Back to Home link */}
      <div className="relative z-10 mb-3 w-full max-w-[440px]">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/25 bg-[#061812]/80 px-3 py-1.5 text-xs font-medium text-[#D6AD43]/90 backdrop-blur-md transition-colors hover:border-[#D6AD43]/60 hover:text-[#F5D78E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Home
        </Link>
      </div>

      {/* Centered Minimal Elegant Authentication Panel */}
      <main className="auth-card-enter relative z-10 w-full max-w-[440px]">
        <div className="relative overflow-hidden rounded-[22px] border border-[#D6AD43]/45 bg-gradient-to-b from-[#07221B]/96 via-[#051B16]/97 to-[#041410]/98 px-5 pb-10 pt-7 shadow-[0_24px_80px_rgba(0,0,0,0.72),0_0_45px_rgba(214,173,67,0.12)] sm:px-8 sm:pb-12 sm:pt-8">
          {/* Warm ambient lantern glow at bottom-right & crown glow at top */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-[#D6AD43]/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-8 -right-6 h-40 w-40 rounded-full bg-[#F59E0B]/18 blur-2xl"
          />

          {/* Inner Decorative Gold Arched Frame */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 620"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-3 h-[calc(100%-24px)] w-[calc(100%-24px)]"
          >
            <path
              d="M 16 110 L 16 588 Q 16 604 32 604 L 368 604 Q 384 604 384 588 L 384 110 Q 340 104 318 68 Q 272 16 200 16 Q 128 16 82 68 Q 60 104 16 110 Z"
              fill="none"
              stroke="rgba(214,173,67,0.45)"
              strokeWidth="1.2"
            />
          </svg>

          {/* Top-left snow-covered pine branch accent */}
          <svg
            aria-hidden="true"
            viewBox="0 0 110 90"
            className="pointer-events-none absolute -left-1 -top-1 h-16 w-20 opacity-90 sm:h-20 sm:w-24"
          >
            <path d="M0 0 L76 22 L46 28 L66 44 L30 40 L40 60 L0 48 Z" fill="#0B3325" />
            <path d="M0 10 L62 24 L38 30 L52 42 L20 38 Z" fill="#134E3A" />
            <path d="M4 3 C24 8 44 14 66 20 C52 21 38 19 20 14 Z" fill="#E6F0F5" opacity="0.85" />
            <path d="M8 22 C24 27 38 33 52 40 C38 39 24 34 10 29 Z" fill="#E6F0F5" opacity="0.75" />
            <circle cx="52" cy="18" r="1.4" fill="#FDE68A" />
            <circle cx="28" cy="34" r="1.3" fill="#FDE68A" />
          </svg>

          {/* Top-right snow-covered pine branch accent */}
          <svg
            aria-hidden="true"
            viewBox="0 0 110 90"
            className="pointer-events-none absolute -right-1 -top-1 h-16 w-20 -scale-x-100 opacity-90 sm:h-20 sm:w-24"
          >
            <path d="M0 0 L76 22 L46 28 L66 44 L30 40 L40 60 L0 48 Z" fill="#0B3325" />
            <path d="M0 10 L62 24 L38 30 L52 42 L20 38 Z" fill="#134E3A" />
            <path d="M4 3 C24 8 44 14 66 20 C52 21 38 19 20 14 Z" fill="#E6F0F5" opacity="0.85" />
            <path d="M8 22 C24 27 38 33 52 40 C38 39 24 34 10 29 Z" fill="#E6F0F5" opacity="0.75" />
            <circle cx="48" cy="20" r="1.4" fill="#FDE68A" />
          </svg>

          {/* Bottom-left snow-dusted pine + red winter berries */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 75"
            className="pointer-events-none absolute -bottom-1 -left-1 h-14 w-24 opacity-85 sm:h-16 sm:w-28"
          >
            <path d="M0 75 L0 26 L36 44 L54 32 L78 58 L108 66 L108 75 Z" fill="#0B3325" />
            <path d="M0 44 L28 52 L48 44 L76 62 L92 75 L0 75 Z" fill="#134E3A" />
            <path d="M2 28 C18 35 30 42 46 42 C34 45 18 43 4 36 Z" fill="#E6F0F5" opacity="0.82" />
            <circle cx="44" cy="58" r="3.4" fill="#B91C1C" />
            <circle cx="52" cy="61" r="3" fill="#DC2626" />
            <circle cx="48" cy="53" r="2.6" fill="#EF4444" />
          </svg>

          {/* Bottom-right warm lantern & berries */}
          <svg
            aria-hidden="true"
            viewBox="0 0 110 95"
            className="pointer-events-none absolute bottom-0 right-1 h-16 w-20 opacity-95 sm:h-20 sm:w-24"
          >
            <defs>
              <radialGradient id="authLanternGlow" cx="50%" cy="55%" r="50%">
                <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="68" cy="58" r="32" fill="url(#authLanternGlow)" />
            {/* Pine sprig behind lantern */}
            <path d="M18 95 L44 74 L74 78 L105 64 L110 95 Z" fill="#0B3325" />
            {/* Lantern body */}
            <path d="M62 24 L74 24 L70 30 L66 30 Z" fill="#92702A" />
            <rect x="57" y="34" width="22" height="32" rx="3" fill="#1F1A14" stroke="#D6AD43" strokeWidth="1.2" />
            <rect x="61" y="39" width="14" height="22" rx="2" fill="#FDE68A" opacity="0.88" />
            <ellipse cx="68" cy="50" rx="3.5" ry="6" fill="#FFFFFF" opacity="0.9" />
            <rect x="55" y="66" width="26" height="5" rx="1.5" fill="#2A2117" stroke="#D6AD43" strokeWidth="0.9" />
            {/* Winter berries */}
            <circle cx="42" cy="76" r="4" fill="#B91C1C" />
            <circle cx="49" cy="79" r="3.6" fill="#DC2626" />
            <circle cx="45" cy="71" r="3.2" fill="#EF4444" />
          </svg>

          {/* Brand Header inside Arched Crown */}
          <div className="relative z-10 flex flex-col items-center text-center">
            {/* Gold Christmas Tree Creator Logo */}
            <div className="mb-1.5 flex h-10 w-10 items-center justify-center">
              <svg viewBox="0 0 40 44" className="h-9 w-9 drop-shadow-[0_0_12px_rgba(214,173,67,0.45)]" aria-hidden="true">
                <polygon
                  points="20,2 21.8,6.2 26.2,6.6 22.8,9.4 23.8,13.8 20,11.4 16.2,13.8 17.2,9.4 13.8,6.6 18.2,6.2"
                  fill="#F5D78E"
                />
                <polygon points="20,11 11,22 29,22" fill="#D6AD43" />
                <polygon points="20,17 8,30 32,30" fill="#E6C35C" />
                <polygon points="20,24 5,38 35,38" fill="#C99A33" />
                <rect x="17.5" y="38" width="5" height="4.5" rx="1" fill="#8C6820" />
              </svg>
            </div>
            <p className="font-editorial text-lg leading-tight font-semibold tracking-wide text-[#F3D88C]">
              Christmas Tree
            </p>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="h-px w-4 bg-[#D6AD43]/60" />
              <span className="font-editorial text-sm tracking-[0.14em] text-[#E6C770]">
                Creator
              </span>
              <span className="h-px w-4 bg-[#D6AD43]/60" />
            </div>

            <h1 className="mt-5 font-editorial text-2xl font-semibold tracking-wide text-[#FAF7F0] sm:text-[28px]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 max-w-[310px] text-xs leading-relaxed text-[#A8BEB4]">
                {subtitle}
              </p>
            )}
          </div>

          {/* Form / Page Content */}
          <div className="relative z-10 mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}
