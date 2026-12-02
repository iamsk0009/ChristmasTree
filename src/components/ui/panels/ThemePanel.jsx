import { Check, ChevronRight, Sparkles } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  selectEnvironmentPreset,
  setEnvironmentPreset,
} from '../../../features/environment/environmentSlice';
import { selectThemePreset } from '../../../features/configurator/configuratorSlice';
import { updateSharedTreeConfig } from '../../../features/savedTrees/savedTreesSlice';
import { SIMULATED_CURRENT_USER } from '../../../data/mockSharedTreesData';
import { THEME_OPTIONS } from '../../../data/selectionCatalog';

export default function ThemePanel({ onCollapse, sharedTree = null }) {
  const dispatch = useAppDispatch();
  const reduxPreset = useAppSelector(selectEnvironmentPreset);

  const isSharedMode = Boolean(sharedTree);
  const isOwner = !isSharedMode || sharedTree.ownerId === SIMULATED_CURRENT_USER.id;
  const preset = isSharedMode ? sharedTree.themeId || 'classic-red' : reduxPreset;

  const handleSelectTheme = (theme) => {
    if (isSharedMode) {
      if (!isOwner) return;
      dispatch(
        updateSharedTreeConfig({
          sharedTreeId: sharedTree.id,
          actorId: sharedTree.ownerId,
          themeId: theme.id,
          themeLabel: theme.name,
        })
      );
      return;
    }

    dispatch(setEnvironmentPreset(theme.id));
    dispatch(
      selectThemePreset({
        id: theme.id,
        name: theme.name,
        colors: theme.colors,
      })
    );
  };

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-2 border-b border-[#F7F3E9]/8 pb-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
            Themes &amp; Atmosphere
          </h2>
          <p className="mt-0.5 text-[10.5px] text-[#8BA399]">
            Independently set lighting &amp; scene mood.
          </p>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse panel"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mb-3 flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-[#D6AD43]" />
        <span className="text-[10px] font-semibold tracking-[0.16em] uppercase text-[#D6AD43]">
          Scene Themes
        </span>
      </div>

      {isSharedMode && !isOwner && (
        <div className="mb-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200/90">
          Read-only: Only <span className="font-semibold text-amber-100">{sharedTree.ownerName}</span> can change this shared tree&apos;s theme.
        </div>
      )}

      <div className={`grid grid-cols-2 gap-2.5 ${!isOwner ? 'pointer-events-none opacity-55' : ''}`}>
        {THEME_OPTIONS.map((theme) => {
          const active = preset === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              disabled={!isOwner}
              onClick={() => handleSelectTheme(theme)}
              aria-pressed={active}
              className={`group relative overflow-hidden rounded-xl border bg-[#051816] text-left transition-all ${
                active
                  ? 'border-[#D6AD43] shadow-[0_0_16px_rgba(214,173,67,0.28)]'
                  : 'border-[#F7F3E9]/12 opacity-85 hover:border-[#D6AD43]/45 hover:opacity-100'
              }`}
            >
              <div className="relative h-24 w-full overflow-hidden">
                <img
                  src={theme.previewImage}
                  alt={theme.name}
                  className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#041412]/95 via-[#041412]/35 to-transparent" />
                {active && (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#D6AD43] text-[#071C16]">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                )}
                <span className="absolute inset-x-2 bottom-1.5 text-[11px] font-semibold text-[#F7F3E9]">
                  {theme.name}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
