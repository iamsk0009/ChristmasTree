import { LIGHT_STYLES } from '../data/decorationCatalog.js';

/**
 * Resolves the effective fairy lights configuration for Personal and Shared trees,
 * preserving custom colors (`useCustomColor` / `customColor`) and legacy `color`-based configs.
 */
export function resolveLightsConfig(lightsOverride, reduxLights) {
  if (!lightsOverride) return reduxLights;
  const resolvedCustomColor =
    lightsOverride.customColor || lightsOverride.color || '#FFF3D6';
  const useCustomColor =
    typeof lightsOverride.useCustomColor === 'boolean'
      ? lightsOverride.useCustomColor
      : Boolean(
          lightsOverride.color &&
            !LIGHT_STYLES.some((s) => s.id === lightsOverride.style)
        );
  return {
    enabled: lightsOverride.enabled ?? true,
    style: lightsOverride.style ?? 'golden-glow',
    brightness: lightsOverride.brightness ?? 1.5,
    glowIntensity: lightsOverride.glowIntensity ?? 1,
    density: lightsOverride.density ?? 0.75,
    useCustomColor,
    customColor: resolvedCustomColor,
  };
}
