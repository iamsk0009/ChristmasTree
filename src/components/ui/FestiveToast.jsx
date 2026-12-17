import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react';
import { createToastTimerController } from '../../utils/toastTimers';

const VARIANT_STYLES = {
  info: {
    Icon: Sparkles,
    border: 'border-[#D6AD43]/45',
    bg: 'bg-gradient-to-br from-[#0F5A45]/75 via-[#072B22]/82 to-[#041813]/88',
    iconWrap: 'border-[#D6AD43]/40 bg-[#D6AD43]/15 text-[#F5D78E]',
    titleColor: 'text-[#F5D78E]',
    glow: 'shadow-[0_18px_48px_rgba(0,0,0,0.52),0_0_24px_rgba(214,173,67,0.14),inset_0_1px_0_rgba(255,250,235,0.22)]',
  },
  success: {
    Icon: CheckCircle2,
    border: 'border-emerald-400/45',
    bg: 'bg-gradient-to-br from-[#0F634C]/78 via-[#073227]/84 to-[#041A14]/90',
    iconWrap: 'border-emerald-400/40 bg-emerald-500/18 text-emerald-300',
    titleColor: 'text-emerald-200',
    glow: 'shadow-[0_18px_48px_rgba(0,0,0,0.52),0_0_24px_rgba(52,211,153,0.14),inset_0_1px_0_rgba(255,250,235,0.22)]',
  },
  warning: {
    Icon: AlertTriangle,
    border: 'border-[#E5C158]/50',
    bg: 'bg-gradient-to-br from-[#174E3E]/78 via-[#102E24]/84 to-[#071813]/90',
    iconWrap: 'border-[#E5C158]/45 bg-[#D6AD43]/18 text-[#F5D78E]',
    titleColor: 'text-[#F5D78E]',
    glow: 'shadow-[0_18px_48px_rgba(0,0,0,0.52),0_0_24px_rgba(229,193,88,0.16),inset_0_1px_0_rgba(255,250,235,0.22)]',
  },
  error: {
    Icon: AlertCircle,
    border: 'border-rose-400/45',
    bg: 'bg-gradient-to-br from-[#2B1519]/80 via-[#181014]/86 to-[#0B1211]/92',
    iconWrap: 'border-rose-400/40 bg-rose-500/18 text-rose-300',
    titleColor: 'text-rose-200',
    glow: 'shadow-[0_18px_48px_rgba(0,0,0,0.55),0_0_24px_rgba(244,63,94,0.15),inset_0_1px_0_rgba(255,250,235,0.18)]',
  },
};

const POSITION_CLASSES = {
  'top-right': 'pointer-events-none fixed right-3 top-16 z-50 w-[min(92vw,370px)] sm:right-4',
  'bottom-center': 'pointer-events-none fixed bottom-5 left-1/2 z-50 w-[min(92vw,370px)] -translate-x-1/2',
  inline: 'pointer-events-none w-full max-w-[min(92vw,420px)]',
};

/**
 * Unified glassmorphism emerald & gold toast notification.
 * Supports info/success/warning/error variants, smooth enter/exit, and responsive sizing.
 */
export default function FestiveToast({
  toast,
  onDismiss,
  duration,
  position = 'top-right',
  compact = false,
  className = '',
}) {
  const [isExiting, setIsExiting] = useState(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const controllerRef = useRef(null);
  if (!controllerRef.current) {
    controllerRef.current = createToastTimerController({
      onStartExit: () => setIsExiting(true),
      onFinishDismiss: () => {
        setIsExiting(false);
        onDismissRef.current?.();
      },
    });
  }

  const variant = toast && VARIANT_STYLES[toast.variant] ? toast.variant : 'info';
  const toastKey = toast
    ? `${toast.id ?? ''}|${variant}|${toast.title ?? ''}|${toast.message ?? ''}`
    : '';

  const triggerDismiss = useCallback(() => {
    if (!onDismissRef.current) return;
    controllerRef.current.triggerDismiss();
  }, []);

  useEffect(() => {
    const controller = controllerRef.current;
    controller.clearAll();
    setIsExiting(false);

    if (!toastKey) {
      return undefined;
    }

    controller.schedule(variant, duration);
    return () => {
      controller.clearAll();
    };
  }, [toastKey, variant, duration]);

  if (!toast) return null;

  const style = VARIANT_STYLES[variant];
  const { Icon } = style;
  const posClass = POSITION_CLASSES[position] || POSITION_CLASSES['top-right'];
  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`${posClass} ${className}`}
    >
      <div
        className={`${
          isExiting ? 'ct-toast-exit' : 'ct-toast-enter'
        } pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded-2xl border ${style.border} ${style.bg} ${
          compact ? 'px-3.5 py-2.5' : 'p-3.5'
        } text-[#F7F3E9] ${style.glow} backdrop-blur-2xl`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-[#F7DF94]/60 to-transparent"
        />

        <span
          className={`flex shrink-0 items-center justify-center rounded-xl border ${style.iconWrap} ${
            compact ? 'h-7 w-7' : 'mt-0.5 h-8 w-8 self-start'
          }`}
        >
          <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          {toast.title && (
            <p
              className={`font-editorial text-sm font-semibold leading-snug ${style.titleColor}`}
            >
              {toast.title}
            </p>
          )}
          {toast.message && (
            <p
              className={`${
                toast.title ? 'mt-0.5' : ''
              } text-[11.5px] leading-relaxed text-[#E3EDE8]`}
            >
              {toast.message}
            </p>
          )}
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={triggerDismiss}
            aria-label="Dismiss notification"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#B5C9C0] transition-colors hover:bg-white/10 hover:text-[#F7F3E9]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
