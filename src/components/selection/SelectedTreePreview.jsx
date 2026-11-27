import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

/**
 * Compact selected tree + theme preview & action bar.
 * Replaceable with an interactive R3F preview in a future phase.
 */
export default function SelectedTreePreview({
  tree,
  theme,
  validationMsg,
  onContinue,
}) {
  const thumbRef = useRef(null);

  useEffect(() => {
    if (!thumbRef.current) return;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion) return;

    gsap.fromTo(
      thumbRef.current,
      { scale: 0.94, opacity: 0.65 },
      { scale: 1, opacity: 1, duration: 0.35, ease: 'power2.out' }
    );
  }, [tree?.id, theme?.id]);

  return (
    <section
      aria-label="Selection preview and continue"
      className="reveal-block mt-4 rounded-2xl border border-[#D6AD43]/25 bg-[#051816]/90 px-4 py-3.5 sm:px-5 sm:py-4"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        {/* Selected preview + summary */}
        <div className="flex min-w-0 flex-1 items-center gap-3.5">
          <div
            ref={thumbRef}
            className="relative flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#D6AD43]/40 bg-[#061a19] p-1"
          >
            <img
              src={tree.previewImage}
              alt={tree.name}
              className="h-full w-full object-contain object-center"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#D6AD43]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Selected Configuration</span>
            </div>
            <p className="mt-0.5 truncate font-editorial text-lg font-semibold leading-tight text-[#F7F3E9] sm:text-xl">
              {tree.name}{' '}
              <span className="text-[#F7F3E9]/40">·</span>{' '}
              <span className="text-[#D6AD43]">{theme.name}</span>
            </p>
            <div className="mt-1 flex items-center gap-1.5">
              {theme.swatches.map((hex) => (
                <span
                  key={hex}
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                  style={{ backgroundColor: hex }}
                />
              ))}
              <span className="ml-1 truncate text-[11px] text-[#F7F3E9]/60">
                {theme.description}
              </span>
            </div>
            {validationMsg && (
              <p className="mt-1 text-xs text-rose-400">{validationMsg}</p>
            )}
          </div>
        </div>

        {/* Continue button */}
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-7 py-3 text-xs font-semibold tracking-wide text-[#071C16] shadow-[0_6px_24px_rgba(214,173,67,0.35)] transition-all duration-200 hover:scale-[1.03] hover:brightness-105 sm:text-sm"
        >
          <span>Continue to Customize</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
