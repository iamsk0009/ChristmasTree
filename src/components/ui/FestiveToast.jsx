import { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';

/**
 * Reusable non-blocking emerald & gold toast notification.
 * Automatically dismisses after `duration` ms (default 5000ms).
 */
export default function FestiveToast({
  toast,
  onDismiss,
  duration = 5000,
  className = '',
}) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      onDismiss?.();
    }, duration);
    return () => clearTimeout(timer);
  }, [toast, duration, onDismiss]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed right-4 top-16 z-50 w-[min(92vw,360px)] ${className}`}
    >
      <div className="wish-popup-enter pointer-events-auto flex items-start gap-3 rounded-2xl border border-[#D6AD43]/45 bg-[#061812]/95 p-3.5 text-[#F7F3E9] shadow-[0_18px_45px_rgba(0,0,0,0.65),0_0_24px_rgba(214,173,67,0.14)] backdrop-blur-xl">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D6AD43]/35 bg-[#0B291F] text-[#D6AD43]">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          {toast.title && (
            <p className="font-editorial text-sm font-semibold leading-snug text-[#F5D78E]">
              {toast.title}
            </p>
          )}
          {toast.message && (
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#C7D6CF]">
              {toast.message}
            </p>
          )}
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[#8BA399] transition-colors hover:bg-white/10 hover:text-[#F7F3E9]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
