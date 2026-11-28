import { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Hand,
  Info,
  Loader2,
  ScanLine,
  Sparkles,
  X,
} from 'lucide-react';

const VARIANT_STYLES = {
  info: {
    border: 'border-[#D6AD43]/40',
    iconColor: 'text-[#F5D78E]',
    Icon: Info,
  },
  loading: {
    border: 'border-[#D6AD43]/45',
    iconColor: 'text-[#D6AD43]',
    Icon: Loader2,
  },
  scanning: {
    border: 'border-[#D6AD43]/35',
    iconColor: 'text-[#F5D78E]',
    Icon: ScanLine,
  },
  success: {
    border: 'border-emerald-400/45',
    iconColor: 'text-emerald-300',
    Icon: CheckCircle2,
  },
  manual: {
    border: 'border-[#D6AD43]/50',
    iconColor: 'text-[#F5D78E]',
    Icon: Hand,
  },
  warning: {
    border: 'border-amber-400/45',
    iconColor: 'text-amber-300',
    Icon: AlertTriangle,
  },
  error: {
    border: 'border-rose-400/50',
    iconColor: 'text-rose-300',
    Icon: AlertTriangle,
  },
  ready: {
    border: 'border-[#D6AD43]/50',
    iconColor: 'text-[#F5D78E]',
    Icon: Sparkles,
  },
};

/**
 * Lightweight, mobile-safe in-app AR notification pill.
 * Avoids backdrop-blur inside WebXR dom-overlay to prevent GPU stalls on Android.
 */
export default function ARNotification({
  notification,
  onDismiss,
  autoDismissMs = 3500,
}) {
  const isPersistent =
    Boolean(notification?.persistent) || notification?.variant === 'error';

  useEffect(() => {
    if (!notification || isPersistent || !onDismiss) return undefined;
    const timer = window.setTimeout(() => {
      onDismiss(notification.id);
    }, notification.durationMs || autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [notification, isPersistent, onDismiss, autoDismissMs]);

  if (!notification?.message) return null;

  const style = VARIANT_STYLES[notification.variant] || VARIANT_STYLES.info;
  const Icon = style.Icon;
  const isSpinning = notification.variant === 'loading';

  return (
    <div
      role={notification.variant === 'error' ? 'alert' : 'status'}
      aria-live={notification.variant === 'error' ? 'assertive' : 'polite'}
      className={`pointer-events-auto mx-auto flex w-full max-w-sm items-center gap-2.5 rounded-2xl border ${style.border} bg-[#041512]/94 px-3.5 py-2.5 text-xs text-[#FAF7F0] shadow-xl transition-all duration-200 animate-[wish-popup-enter_200ms_ease-out]`}
    >
      <Icon
        className={`h-4 w-4 shrink-0 ${style.iconColor} ${
          isSpinning ? 'animate-spin' : ''
        }`}
      />
      <p className="min-w-0 flex-1 leading-snug text-[#FAF7F0]/95">
        {notification.message}
      </p>
      {isPersistent && onDismiss && (
        <button
          type="button"
          onClick={() => onDismiss(notification.id)}
          aria-label="Dismiss notification"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#FAF7F0]/70 hover:bg-white/10 hover:text-[#FAF7F0]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
