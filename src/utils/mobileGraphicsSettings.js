/**
 * Adaptive graphics quality profiles for mobile vs desktop WebGL & WebXR rendering.
 */

export const GRAPHICS_PRESETS = {
  low: {
    id: 'low',
    label: 'Low',
    dpr: [1, 1],
    shadows: false,
    shadowMapSize: [512, 512],
    sparklesCount: 0,
    antialias: false,
    maxFairyLights: 60,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    dpr: [1, 1.25],
    shadows: false,
    shadowMapSize: [512, 512],
    sparklesCount: 20,
    antialias: false,
    maxFairyLights: 100,
  },
  high: {
    id: 'high',
    label: 'High',
    dpr: [1, 1.5],
    shadows: 'soft',
    shadowMapSize: [1024, 1024],
    sparklesCount: 45,
    antialias: true,
    maxFairyLights: 160,
  },
};

export function detectRecommendedGraphicsTier({
  navigatorObj = typeof navigator !== 'undefined' ? navigator : null,
  windowObj = typeof window !== 'undefined' ? window : null,
} = {}) {
  const ua = String(navigatorObj?.userAgent || '');
  const isMobile =
    /Android|iPhone|iPad|iPod/i.test(ua) ||
    Boolean(windowObj?.matchMedia?.('(pointer: coarse)')?.matches);

  const mem = Number(navigatorObj?.deviceMemory || 0);
  const cores = Number(navigatorObj?.hardwareConcurrency || 0);
  const dpr = Number(windowObj?.devicePixelRatio || 1);
  const saveData = Boolean(navigatorObj?.connection?.saveData);
  const reducedMotion = Boolean(
    windowObj?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );

  if (saveData || reducedMotion) {
    return 'low';
  }

  if (isMobile) {
    if ((mem > 0 && mem <= 3) || (cores > 0 && cores <= 4)) {
      return 'low';
    }
    return 'balanced';
  }

  if ((mem > 0 && mem <= 4) || (cores > 0 && cores <= 2) || dpr > 2.5) {
    return 'balanced';
  }

  return 'high';
}

export function getAdaptiveGraphicsProfile(overrideTier = null) {
  const tier =
    overrideTier && GRAPHICS_PRESETS[overrideTier]
      ? overrideTier
      : detectRecommendedGraphicsTier();
  return GRAPHICS_PRESETS[tier];
}
