import { AR_BASE_GLB_PATH, AR_ERROR_CODES } from '../constants/arConstants.js';
import { createARError } from '../utils/arErrors.js';

/**
 * Resolves an absolute HTTPS URL from a relative public path when running in a browser.
 */
export function toPublicHttpsUrl(assetPath, origin = typeof window !== 'undefined' ? window.location.origin : '') {
  if (!assetPath || typeof assetPath !== 'string') return '';
  if (assetPath.startsWith('blob:')) return assetPath;
  if (/^https:\/\//i.test(assetPath)) return assetPath;
  if (/^http:\/\//i.test(assetPath)) return assetPath;
  if (!origin) return '';
  const cleanPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`;
  return `${origin}${cleanPath}`;
}

/**
 * Builds a Google Scene Viewer Android intent URL.
 * Rejects blob: URLs because Scene Viewer requires a publicly reachable HTTPS URL.
 */
export function buildSceneViewerIntentUrl({
  glbUrl,
  title = 'Christmas Tree',
  fallbackUrl = typeof window !== 'undefined' ? window.location.href : 'https://christmastree.app',
  mode = 'ar_preferred',
} = {}) {
  if (!glbUrl || typeof glbUrl !== 'string') {
    throw createARError(AR_ERROR_CODES.MISSING_ASSET, 'A valid GLB URL is required for Scene Viewer.');
  }
  if (glbUrl.startsWith('blob:')) {
    throw createARError(
      AR_ERROR_CODES.EXPORT_FAILED,
      'Google Scene Viewer requires a publicly hosted HTTPS GLB URL and cannot open local blob exports.'
    );
  }
  if (!/^https:\/\//i.test(glbUrl)) {
    throw createARError(
      AR_ERROR_CODES.NETWORK_FAILURE,
      'Google Scene Viewer requires an HTTPS URL (local HTTP origins are not supported by Scene Viewer).'
    );
  }

  const params = new URLSearchParams({
    file: glbUrl,
    mode,
    title,
  });

  return `intent://arvr.google.com/scene-viewer/1.0?${params.toString()}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end;`;
}

/**
 * Launches Google Scene Viewer on Android.
 * Never silently replaces a customized tree with the static base GLB unless
 * allowStaticFallback is explicitly true.
 */
export function launchAndroidSceneViewer({
  glbUrl = toPublicHttpsUrl(AR_BASE_GLB_PATH),
  serializedConfig = null,
  allowStaticFallback = false,
  fallbackUrl,
} = {}) {
  if (typeof window === 'undefined') {
    throw createARError(AR_ERROR_CODES.UNSUPPORTED_DEVICE, 'Scene Viewer requires a browser environment.');
  }

  if (serializedConfig?.hasCustomizations && !allowStaticFallback) {
    throw createARError(
      AR_ERROR_CODES.EXPORT_FAILED,
      'Your tree has custom colors, ornaments, or lights that cannot be sent via Scene Viewer without hosted GLB storage. Choose "Launch Base Tree" or use a WebXR-capable Android Chrome browser.'
    );
  }

  const intentUrl = buildSceneViewerIntentUrl({
    glbUrl,
    title: serializedConfig?.groupName || 'Christmas Tree',
    fallbackUrl: fallbackUrl || window.location.href,
  });

  window.location.href = intentUrl;
  return { launched: true, intentUrl };
}
