import {
  Eye,
  EyeOff,
  Maximize2,
  Palette,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  resetTreeColor,
  selectBranchDensity,
  selectColorModified,
  selectShowTrunk,
  selectTreeColor,
  selectTreeScale,
  setShowTrunk,
  setTreeColor,
  setTreeScale,
} from '../../features/tree/treeSlice';

const COLOR_PRESETS = [
  { label: 'Classic Fir', value: '#176B38' },
  { label: 'Deep Spruce', value: '#0F4C29' },
  { label: 'Blue Pine', value: '#1B5E5A' },
  { label: 'Alpine Sage', value: '#2D6A4F' },
];

export default function SceneToolbar() {
  const dispatch = useAppDispatch();
  const color = useAppSelector(selectTreeColor);
  const colorModified = useAppSelector(selectColorModified);
  const scale = useAppSelector(selectTreeScale);
  const branchDensity = useAppSelector(selectBranchDensity);
  const showTrunk = useAppSelector(selectShowTrunk);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
      <div className="pointer-events-auto flex flex-wrap items-center gap-4 rounded-2xl border border-stone-200/80 bg-white/85 px-4 py-3 shadow-lg shadow-stone-900/5 backdrop-blur-md sm:gap-5 sm:px-5">
        {/* Foliage Color */}
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <Palette className="h-3.5 w-3.5 text-stone-500" />
            Color
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              title="Original GLB foliage color"
              onClick={() => dispatch(resetTreeColor())}
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                !colorModified
                  ? 'bg-stone-800 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              <RotateCcw className="h-2.5 w-2.5" />
              Original
            </button>
            {COLOR_PRESETS.map((preset) => {
              const active =
                colorModified &&
                color.toLowerCase() === preset.value.toLowerCase();
              return (
                <button
                  key={preset.value}
                  type="button"
                  title={preset.label}
                  aria-label={`Set tree color to ${preset.label}`}
                  onClick={() => dispatch(setTreeColor(preset.value))}
                  className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
                    active
                      ? 'ring-2 ring-stone-800 ring-offset-2 ring-offset-white'
                      : 'ring-1 ring-stone-300'
                  }`}
                  style={{ backgroundColor: preset.value }}
                />
              );
            })}
            <label
              title="Custom color"
              className="relative ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-stone-300 bg-stone-100"
            >
              <input
                type="color"
                aria-label="Custom tree color"
                value={color}
                onChange={(e) => dispatch(setTreeColor(e.target.value))}
                className="h-8 w-8 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        <div className="hidden h-6 w-px bg-stone-200 sm:block" />

        {/* Tree Scale */}
        <label className="flex items-center gap-2.5">
          <span className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <Maximize2 className="h-3.5 w-3.5 text-stone-500" />
            Scale
          </span>
          <input
            type="range"
            min="0.65"
            max="1.35"
            step="0.05"
            value={scale}
            aria-label="Tree scale"
            onChange={(e) => dispatch(setTreeScale(Number(e.target.value)))}
            className="h-1.5 w-20 cursor-pointer accent-[#176B38] sm:w-24"
          />
          <span className="w-8 text-right font-mono text-xs text-stone-500">
            {scale.toFixed(2)}
          </span>
        </label>

        <div className="hidden h-6 w-px bg-stone-200 sm:block" />

        {/* Branch Density (disabled for static GLB) */}
        <label
          className="flex cursor-not-allowed items-center gap-2 opacity-55"
          title="Fixed in downloaded GLB model (Phase 02)"
        >
          <span className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
            <Sparkles className="h-3.5 w-3.5 text-stone-500" />
            Density
          </span>
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.1"
            value={branchDensity}
            disabled
            aria-label="Branch density (fixed in GLB)"
            className="h-1.5 w-16 cursor-not-allowed accent-stone-400"
          />
          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">
            GLB Fixed
          </span>
        </label>

        <div className="hidden h-6 w-px bg-stone-200 sm:block" />

        {/* Trunk Visibility */}
        <button
          type="button"
          onClick={() => dispatch(setShowTrunk(!showTrunk))}
          aria-pressed={showTrunk}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
            showTrunk
              ? 'bg-stone-900 text-white hover:bg-stone-800'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          {showTrunk ? (
            <Eye className="h-3.5 w-3.5" />
          ) : (
            <EyeOff className="h-3.5 w-3.5" />
          )}
          Trunk
        </button>
      </div>
    </div>
  );
}
