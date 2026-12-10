import { RotateCcw, TreePine } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  applyTreeStylePreset,
  resetTreeColor,
  resetTrunkColor,
  selectColorModified,
  selectTreeColor,
  selectTreeScale,
  selectTreeStyleId,
  selectTreeWidthScale,
  selectTrunkColor,
  selectTrunkColorModified,
  setTreeColor,
  setTreeScale,
  setTreeWidthScale,
  setTrunkColor,
  TREE_STYLE_PRESETS,
} from '../../../features/tree/treeSlice';
import { useSliderHistory } from '../../../hooks/useSliderHistory';
import { useSharedTreeOwnerConfig } from '../../../hooks/useSharedTreeOwnerConfig';

const FOLIAGE_PRESETS = [
  { label: 'Classic Fir', value: '#176B38' },
  { label: 'Deep Spruce', value: '#0F4C29' },
  { label: 'Blue Pine', value: '#1B5E5A' },
  { label: 'Alpine Sage', value: '#2D6A4F' },
  { label: 'Frosted Pine', value: '#3A7A6A' },
];

const TRUNK_PRESETS = [
  { label: 'Warm Bark', value: '#4E3524' },
  { label: 'Dark Walnut', value: '#342217' },
  { label: 'Cedar', value: '#6A4329' },
];

function getPercent(value, min, max) {
  const clamped = Math.min(max, Math.max(min, Number(value) || 0));
  return (((clamped - min) / (max - min)) * 100).toFixed(2);
}

export default function ChooseTreeStep({
  sharedTree = null,
  hideStylePresets = false,
  compact = false,
}) {
  const dispatch = useAppDispatch();
  const {
    isSharedMode: isShared,
    isOwner,
    treeConfiguration,
    updateSharedConfig,
  } =
    useSharedTreeOwnerConfig(sharedTree);

  const reduxStyleId = useAppSelector(selectTreeStyleId);
  const reduxColor = useAppSelector(selectTreeColor);
  const reduxColorModified = useAppSelector(selectColorModified);
  const reduxTrunkColor = useAppSelector(selectTrunkColor);
  const reduxTrunkModified = useAppSelector(selectTrunkColorModified);
  const reduxScale = useAppSelector(selectTreeScale);
  const reduxWidthScale = useAppSelector(selectTreeWidthScale);

  const styleId = isShared ? treeConfiguration.styleId : reduxStyleId;
  const color = isShared ? treeConfiguration.color : reduxColor;
  const colorModified = isShared
    ? Boolean(treeConfiguration.colorModified)
    : reduxColorModified;
  const trunkColor = isShared ? treeConfiguration.trunkColor : reduxTrunkColor;
  const trunkModified = isShared
    ? Boolean(treeConfiguration.trunkColorModified)
    : reduxTrunkModified;
  const scale = isShared ? treeConfiguration.scale : reduxScale;
  const widthScale = isShared ? treeConfiguration.widthScale : reduxWidthScale;

  const scaleSlider = useSliderHistory();
  const widthSlider = useSliderHistory();
  const readOnly = isShared && !isOwner;

  const handleApplyStyle = (presetId) => {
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

  const handleFoliageColor = (hex) => {
    if (readOnly) return;
    if (isShared) {
      updateSharedConfig({ treeConfiguration: { color: hex, colorModified: true } });
    } else {
      dispatch(setTreeColor(hex));
    }
  };

  const handleResetFoliage = () => {
    if (readOnly) return;
    if (isShared) {
      updateSharedConfig({
        treeConfiguration: { color: '#176B38', colorModified: false },
      });
    } else {
      dispatch(resetTreeColor());
    }
  };

  const handleTrunkColor = (hex) => {
    if (readOnly) return;
    if (isShared) {
      updateSharedConfig({
        treeConfiguration: { trunkColor: hex, trunkColorModified: true },
      });
    } else {
      dispatch(setTrunkColor(hex));
    }
  };

  const handleResetTrunk = () => {
    if (readOnly) return;
    if (isShared) {
      updateSharedConfig({
        treeConfiguration: { trunkColor: '#4E3524', trunkColorModified: false },
      });
    } else {
      dispatch(resetTrunkColor());
    }
  };

  return (
    <div className={compact ? 'py-0.5' : 'space-y-3'}>
      {!compact && readOnly && (
        <p className="rounded-xl border border-[#D6AD43]/25 bg-[#041410]/80 px-3 py-1.5 text-[11px] text-[#F5D78E]">
          Only the tree owner can change tree style, colors, and proportions.
        </p>
      )}

      {/* Tree Style Presets (Mobile / Uncontrolled) */}
      {!hideStylePresets && (
        <div className="ct-scroll flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {Object.entries(TREE_STYLE_PRESETS).map(([id, preset]) => {
            const active = styleId === id;
            return (
              <button
                key={id}
                type="button"
                disabled={readOnly}
                onClick={() => handleApplyStyle(id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all disabled:opacity-50 ${
                  active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/20 text-[#F5D78E]'
                    : 'border-[#F7F3E9]/12 bg-[#041410]/75 text-[#B8CCC3] hover:border-[#D6AD43]/45 hover:text-[#F7F3E9]'
                }`}
              >
                <TreePine className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Colors & Proportions Row */}
      <div
        className={`grid ${
          compact
            ? 'min-h-[68px] grid-cols-4 gap-2'
            : 'grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:gap-2.5 lg:grid-cols-4'
        }`}
      >
        {/* Foliage Color */}
        <div
          className={`flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#04231B]/38 ${
            compact ? 'px-2.5 py-1.5' : 'px-3 py-2 gap-1.5'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D6AD43]">
              Foliage
            </span>
            <button
              type="button"
              disabled={readOnly}
              onClick={handleResetFoliage}
              title="Original foliage color"
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] ${
                !colorModified
                  ? 'bg-[#D6AD43] font-semibold text-[#061812]'
                  : 'bg-white/10 text-[#C7D6CF] hover:text-[#F7F3E9]'
              }`}
            >
              <RotateCcw className="h-2.5 w-2.5" />
              Default
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {FOLIAGE_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                disabled={readOnly}
                title={p.label}
                aria-label={`Foliage color ${p.label}`}
                onClick={() => handleFoliageColor(p.value)}
                className={`rounded-full border transition-transform hover:scale-110 ${
                  compact ? 'h-4 w-4' : 'h-5 w-5'
                } ${
                  colorModified && color.toLowerCase() === p.value.toLowerCase()
                    ? 'border-[#F7F3E9] ring-2 ring-[#D6AD43]'
                    : 'border-white/25'
                }`}
                style={{ backgroundColor: p.value }}
              />
            ))}
          </div>
        </div>

        {/* Trunk Color */}
        <div
          className={`flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#04231B]/38 ${
            compact ? 'px-2.5 py-1.5' : 'px-3 py-2 gap-1.5'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D6AD43]">
              Trunk
            </span>
            <button
              type="button"
              disabled={readOnly}
              onClick={handleResetTrunk}
              title="Original trunk color"
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] ${
                !trunkModified
                  ? 'bg-[#D6AD43] font-semibold text-[#061812]'
                  : 'bg-white/10 text-[#C7D6CF] hover:text-[#F7F3E9]'
              }`}
            >
              <RotateCcw className="h-2.5 w-2.5" />
              Default
            </button>
          </div>
          <div className="flex items-center gap-2">
            {TRUNK_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                disabled={readOnly}
                title={p.label}
                aria-label={`Trunk color ${p.label}`}
                onClick={() => handleTrunkColor(p.value)}
                className={`rounded-full border transition-transform hover:scale-110 ${
                  compact ? 'h-4 w-4' : 'h-5 w-5'
                } ${
                  trunkModified && trunkColor.toLowerCase() === p.value.toLowerCase()
                    ? 'border-[#F7F3E9] ring-2 ring-[#D6AD43]'
                    : 'border-white/25'
                }`}
                style={{ backgroundColor: p.value }}
              />
            ))}
          </div>
        </div>

        {/* Tree Height Scale */}
        <label
          className={`flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#04231B]/38 ${
            compact ? 'px-2.5 py-1.5' : 'px-3 py-2 gap-1'
          }`}
        >
          <div className="flex items-center justify-between text-[10.5px] text-[#C7D6CF]">
            <span className="font-medium">Height</span>
            <span className="font-mono text-[#F5D78E]">{Math.round(scale * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.7"
            max="1.25"
            step="0.01"
            disabled={readOnly}
            value={scale}
            style={{ '--pct': `${getPercent(scale, 0.7, 1.25)}%` }}
            onPointerDown={isShared ? undefined : scaleSlider.onPointerDown}
            onPointerUp={isShared ? undefined : scaleSlider.onPointerUp}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (isShared) {
                updateSharedConfig({ treeConfiguration: { scale: v } }, { debounceMs: 180 });
              }
              else dispatch(setTreeScale(v));
            }}
            className="ct-range w-full"
          />
        </label>

        {/* Branch Width */}
        <label
          className={`flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#04231B]/38 ${
            compact ? 'px-2.5 py-1.5' : 'px-3 py-2 gap-1'
          }`}
        >
          <div className="flex items-center justify-between text-[10.5px] text-[#C7D6CF]">
            <span className="font-medium">Width</span>
            <span className="font-mono text-[#F5D78E]">
              {Math.round(widthScale * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.72"
            max="1.25"
            step="0.01"
            disabled={readOnly}
            value={widthScale}
            style={{ '--pct': `${getPercent(widthScale, 0.72, 1.25)}%` }}
            onPointerDown={isShared ? undefined : widthSlider.onPointerDown}
            onPointerUp={isShared ? undefined : widthSlider.onPointerUp}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (isShared) {
                updateSharedConfig(
                  { treeConfiguration: { widthScale: v } },
                  { debounceMs: 180 }
                );
              }
              else dispatch(setTreeWidthScale(v));
            }}
            className="ct-range w-full"
          />
        </label>
      </div>
    </div>
  );
}
