import { Check, Sparkles } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  selectEnvironmentPreset,
  setEnvironmentPreset,
} from '../../../features/environment/environmentSlice';
import { selectThemePreset as selectConfigThemePreset } from '../../../features/configurator/configuratorSlice';
import { THEME_OPTIONS } from '../../../data/selectionCatalog';
import { useSharedTreeOwnerConfig } from '../../../hooks/useSharedTreeOwnerConfig';

export default function ThemeStep({ sharedTree = null }) {
  const dispatch = useAppDispatch();
  const { isShared, isOwner, commitOwnerConfig } =
    useSharedTreeOwnerConfig(sharedTree);

  const reduxPreset = useAppSelector(selectEnvironmentPreset);
  const configTheme = useAppSelector(selectConfigThemePreset);

  const activePreset = isShared
    ? sharedTree?.themeId || configTheme || reduxPreset
    : reduxPreset;
  const readOnly = isShared && !isOwner;

  const handleSelectTheme = (theme) => {
    if (readOnly) return;
    if (isShared) {
      commitOwnerConfig({ themeId: theme.id, themeLabel: theme.name });
    } else {
      dispatch(setEnvironmentPreset(theme.id));
    }
  };

  return (
    <div className="space-y-3">
      {readOnly && (
        <p className="rounded-xl border border-[#D6AD43]/25 bg-[#041410]/80 px-3 py-1.5 text-[11px] text-[#F5D78E]">
          Only the tree owner can change the backdrop theme.
        </p>
      )}

      <div className="ct-scroll flex items-stretch gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {THEME_OPTIONS.map((theme) => {
          const active = activePreset === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              disabled={readOnly}
              onClick={() => handleSelectTheme(theme)}
              className={`relative flex min-w-[160px] shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all disabled:opacity-50 ${
                active
                  ? 'border-[#D6AD43] bg-[#D6AD43]/18 shadow-[0_0_14px_rgba(214,173,67,0.18)]'
                  : 'border-[#F7F3E9]/12 bg-[#041410]/75 hover:border-[#D6AD43]/45'
              }`}
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15"
                style={{
                  background: `linear-gradient(135deg, ${theme.colors?.[0] || '#07221B'}, ${
                    theme.colors?.[1] || '#D6AD43'
                  })`,
                }}
              >
                {active ? (
                  <Check className="h-4 w-4 text-white drop-shadow" />
                ) : (
                  <Sparkles className="h-4 w-4 text-white/80" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#F7F3E9]">
                  {theme.name}
                </p>
                <p className="truncate text-[10.5px] text-[#9EB5AC]">
                  {theme.subtitle || 'Festive Atmosphere'}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
