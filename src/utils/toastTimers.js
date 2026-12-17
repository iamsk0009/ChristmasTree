export const DEFAULT_TOAST_DURATIONS = {
  success: 3000,
  info: 4000,
  warning: 5000,
  error: 5000,
};

export const TOAST_FADE_OUT_MS = 300;

export function resolveToastDuration(variant, duration) {
  if (duration !== undefined) return duration;
  return DEFAULT_TOAST_DURATIONS[variant] ?? DEFAULT_TOAST_DURATIONS.info;
}

/**
 * Pure timer controller used by FestiveToast and unit tests to guarantee
 * auto-dismiss, 300ms fade-out, timer cleanup on replacement/unmount, and
 * duplicate-callback prevention.
 */
export function createToastTimerController({ onStartExit, onFinishDismiss }) {
  let autoTimer = null;
  let exitTimer = null;
  let isExiting = false;

  const clearAll = () => {
    if (autoTimer !== null) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    if (exitTimer !== null) {
      clearTimeout(exitTimer);
      exitTimer = null;
    }
    isExiting = false;
  };

  const triggerDismiss = () => {
    if (isExiting) return;
    isExiting = true;
    if (autoTimer !== null) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    if (exitTimer !== null) {
      clearTimeout(exitTimer);
      exitTimer = null;
    }
    onStartExit?.();
    exitTimer = setTimeout(() => {
      exitTimer = null;
      isExiting = false;
      onFinishDismiss?.();
    }, TOAST_FADE_OUT_MS);
  };

  const schedule = (variant, duration) => {
    clearAll();
    const ms = resolveToastDuration(variant, duration);
    if (!ms || ms <= 0) return;
    autoTimer = setTimeout(() => {
      autoTimer = null;
      triggerDismiss();
    }, ms);
  };

  return { schedule, triggerDismiss, clearAll };
}
