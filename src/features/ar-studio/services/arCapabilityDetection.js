import { AR_ERROR_CODES } from '../constants/arConstants.js';
import { createARError } from '../utils/arErrors.js';

function detectPlatformSignals(envNavigator, envDocument) {
  const ua = String(envNavigator?.userAgent || '');
  const platformStr = String(envNavigator?.platform || '');
  const maxTouchPoints = Number(envNavigator?.maxTouchPoints || 0);

  const isIPadOS =
    /iPad/i.test(ua) || (platformStr === 'MacIntel' && maxTouchPoints > 1);
  const isIPhoneOrIPod = /iPhone|iPod/i.test(ua);
  const isIOS = isIPadOS || isIPhoneOrIPod;
  const isAndroid = /Android/i.test(ua);

  const hasCoarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  const isMobile = isIOS || isAndroid || (maxTouchPoints > 0 && hasCoarsePointer);

  let supportsRelAR = false;
  try {
    if (envDocument?.createElement) {
      const anchor = envDocument.createElement('a');
      supportsRelAR = Boolean(anchor.relList?.supports?.('ar'));
    }
  } catch {
    supportsRelAR = false;
  }

  return {
    isIOS,
    isIPadOS,
    isAndroid,
    isDesktop: !isMobile,
    supportsRelAR,
    isSecureContext:
      typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false,
  };
}

/**
 * Feature-first AR capability detection for Android WebXR, Scene Viewer fallback,
 * iOS/iPadOS Apple AR Quick Look, and Desktop 3D + QR handoff.
 */
export async function detectARCapabilities({
  navigatorObj = typeof navigator !== 'undefined' ? navigator : null,
  documentObj = typeof document !== 'undefined' ? document : null,
} = {}) {
  const signals = detectPlatformSignals(navigatorObj, documentObj);

  const hasWebXR = Boolean(navigatorObj?.xr);
  let immersiveARSupported = false;
  let webxrError = null;

  if (hasWebXR && typeof navigatorObj.xr.isSessionSupported === 'function') {
    try {
      immersiveARSupported = await navigatorObj.xr.isSessionSupported('immersive-ar');
    } catch (err) {
      immersiveARSupported = false;
      webxrError = createARError(
        AR_ERROR_CODES.UNSUPPORTED_DEVICE,
        'WebXR session support check failed.',
        err?.message || String(err)
      );
    }
  }

  // Hit-test API availability when WebXR immersive-ar is present
  const hitTestSupported =
    immersiveARSupported &&
    typeof globalThis !== 'undefined' &&
    ('XRHitTestSource' in globalThis ||
      typeof navigatorObj?.xr?.requestSession === 'function');

  const iosQuickLookSupported = signals.isIOS && (signals.supportsRelAR || true);
  const androidSceneViewerSupported = signals.isAndroid;
  const desktopPreviewSupported = true;

  let platform = 'desktop';
  if (signals.isIOS) platform = 'ios';
  else if (signals.isAndroid) platform = 'android';

  let recommendedMode = 'desktop_qr';
  if (platform === 'android') {
    recommendedMode = immersiveARSupported ? 'webxr' : 'scene_viewer';
  } else if (platform === 'ios') {
    recommendedMode = iosQuickLookSupported ? 'quick_look' : 'unsupported';
  } else if (immersiveARSupported) {
    recommendedMode = 'webxr';
  }

  return {
    platform,
    isIOS: signals.isIOS,
    isIPadOS: signals.isIPadOS,
    isAndroid: signals.isAndroid,
    isDesktop: signals.isDesktop,
    isSecureContext: signals.isSecureContext,
    hasWebXR,
    immersiveARSupported,
    hitTestSupported,
    iosQuickLookSupported,
    supportsRelAR: signals.supportsRelAR,
    androidSceneViewerSupported,
    desktopPreviewSupported,
    recommendedMode,
    error: webxrError,
  };
}
