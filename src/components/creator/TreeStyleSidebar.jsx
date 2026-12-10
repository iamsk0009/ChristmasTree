import {
  ChevronRight,
  Crown,
  Minus,
  Snowflake,
  Sparkles,
  TreeDeciduous,
  TreePine,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  applyTreeStylePreset,
  selectTreeStyleId,
  TREE_STYLE_PRESETS,
} from '../../features/tree/treeSlice';
import { useSharedTreeOwnerConfig } from '../../hooks/useSharedTreeOwnerConfig';

const STYLE_ICONS = {
  'classic-tree': TreePine,
  'snowy-tree': Snowflake,
  'luxury-tree': Crown,
  'slim-tree': Minus,
  'traditional-tree': TreeDeciduous,
  'modern-tree': Sparkles,
};

export default function TreeStyleSidebar({ sharedTree = null }) {
  const dispatch = useAppDispatch();
  const {
    isSharedMode: isShared,
    isOwner,
    treeConfiguration,
    updateSharedConfig,
  } =
    useSharedTreeOwnerConfig(sharedTree);
  const reduxStyleId = useAppSelector(selectTreeStyleId);
  const activeStyleId = isShared
    ? treeConfiguration.styleId
    : reduxStyleId;
  const readOnly = isShared && !isOwner;

  const handleSelectStyle = (presetId) => {
    if (readOnly) return;
    if (isShared) {
      const preset = TREE_STYLE_PRESETS[presetId];
      if (!preset) return;
      updateSharedConfig({
        treeConfiguration: {
          styleId: presetId,
          color: preset.color,
          colorModified: preset.colorModified,
          trunkColor: preset.trunkColor,
          trunkColorModified: preset.trunkColorModified,
          widthScale: preset.widthScale,
          frostAmount: preset.frostAmount,
        },
      });
    } else {
      dispatch(applyTreeStylePreset(presetId));
    }
  };

  return (
    <nav
      aria-label="Tree styles"
      className="ct-emerald-glass pointer-events-auto hidden lg:flex w-[236px] flex-col gap-1.5 rounded-2xl p-2.5"
    >
      {Object.entries(TREE_STYLE_PRESETS).map(([id, preset]) => {
        const active = activeStyleId === id;
        const Icon = STYLE_ICONS[id] || TreePine;
        return (
          <button
            key={id}
            type="button"
            disabled={readOnly}
            onClick={() => handleSelectStyle(id)}
            aria-pressed={active}
            className={`group flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
              active
                ? 'bg-gradient-to-r from-[#E7C35B] via-[#D6AD43] to-[#C9A64B] font-semibold text-[#031A14] shadow-[0_6px_18px_rgba(201,166,75,0.28)]'
                : 'border border-white/[0.06] bg-white/[0.04] text-[#E2ECE8] hover:border-[#C9A64B]/35 hover:bg-white/[0.09] hover:text-[#F7F3E9]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active
                    ? 'text-[#061812]'
                    : 'text-[#D6AD43] group-hover:text-[#F5D78E]'
                }`}
              />
              <span>{preset.label}</span>
            </span>
            <ChevronRight
              className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                active
                  ? 'translate-x-0.5 text-[#061812]'
                  : 'text-[#8BA399] group-hover:translate-x-0.5 group-hover:text-[#F5D78E]'
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
