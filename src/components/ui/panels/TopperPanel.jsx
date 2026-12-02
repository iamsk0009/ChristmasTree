import {
  Bell,
  ChevronRight,
  Crown,
  Gift,
  Heart,
  Moon,
  Pencil,
  Ribbon,
  Snowflake,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  removeTopper,
  resetTopperColor,
  selectTopperState,
  setTopperColor,
  setTopperGlow,
  setTopperRotation,
  setTopperScale,
  setTopperType,
} from '../../../features/topper/topperSlice';
import { updateSharedTreeConfig } from '../../../features/savedTrees/savedTreesSlice';
import { useSliderHistory } from '../../../hooks/useSliderHistory';
import { SIMULATED_CURRENT_USER } from '../../../data/mockSharedTreesData';
import { TOPPER_OPTIONS } from '../../../data/decorationCatalog';

const TOPPER_ICONS = {
  'golden-star': Star,
  'silver-star': Star,
  snowflake: Snowflake,
  angel: Sparkles,
  'golden-bow': Ribbon,
  'red-velvet-bow': Ribbon,
  'santa-hat': Gift,
  heart: Heart,
  'royal-crown': Crown,
  'golden-bell': Bell,
  'golden-moon': Moon,
  reindeer: Sparkles,
  none: Star,
};

function getPercent(value, min, max) {
  const clamped = Math.min(max, Math.max(min, Number(value) || 0));
  return (((clamped - min) / (max - min)) * 100).toFixed(2);
}

export default function TopperPanel({ onCollapse, sharedTree = null }) {
  const dispatch = useAppDispatch();
  const reduxTopper = useAppSelector(selectTopperState);

  const isSharedMode = Boolean(sharedTree);
  const isOwner = !isSharedMode || sharedTree.ownerId === SIMULATED_CURRENT_USER.id;
  const sharedTopper = sharedTree?.topper || {};
  const sliderHistory = useSliderHistory(isSharedMode);
  const activeType = isSharedMode ? sharedTopper.type || 'none' : reduxTopper.type;
  const defaultColor =
    TOPPER_OPTIONS.find((opt) => opt.id === activeType)?.defaultColor || '#F2C94C';

  const topper = isSharedMode
    ? {
        type: activeType,
        color: sharedTopper.color || defaultColor,
        scale: sharedTopper.scale ?? 1,
        rotationY: sharedTopper.rotationY ?? 0,
        glowIntensity: sharedTopper.glowIntensity ?? 1.2,
      }
    : reduxTopper;

  const updateSharedTopper = (patch) => {
    if (!isSharedMode || !isOwner) return;
    dispatch(
      updateSharedTreeConfig({
        sharedTreeId: sharedTree.id,
        actorId: sharedTree.ownerId,
        topper: { ...sharedTopper, ...patch },
      })
    );
  };

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-2 border-b border-[#F7F3E9]/8 pb-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
            Tree Topper
          </h2>
          <p className="mt-0.5 text-[10.5px] text-[#8BA399]">
            Crown your tree with a glowing topper.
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

      {isSharedMode && !isOwner && (
        <div className="mb-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200/90">
          Read-only: Only <span className="font-semibold text-amber-100">{sharedTree.ownerName}</span> can edit the topper on this shared tree.
        </div>
      )}

      <div className={!isOwner ? 'pointer-events-none opacity-55' : ''}>
      {/* 12 Topper Options + No Topper */}
      <div className="ct-scroll mb-4 grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
        {TOPPER_OPTIONS.map((opt) => {
          const active = topper.type === opt.id;
          const Icon = TOPPER_ICONS[opt.id] || Star;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={!isOwner}
              onClick={() =>
                isSharedMode
                  ? updateSharedTopper({
                      type: opt.id,
                      color: opt.defaultColor || '#F2C94C',
                    })
                  : dispatch(setTopperType(opt.id))
              }
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[10.5px] font-medium transition-all ${
                active
                  ? 'border-[#D6AD43] bg-[#D6AD43]/15 text-[#F7F3E9]'
                  : 'border-[#F7F3E9]/10 bg-[#051816]/80 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
              }`}
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0"
                style={{
                  color: opt.id === 'none' ? '#64748B' : opt.defaultColor,
                }}
              />
              <span className="truncate">{opt.name}</span>
            </button>
          );
        })}
      </div>

      {topper.type !== 'none' && (
        <div className="space-y-3 border-t border-[#F7F3E9]/8 pt-3.5">
          {/* Color */}
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#8BA399]">Topper Color</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isOwner}
                onClick={() =>
                  isSharedMode
                    ? updateSharedTopper({ color: defaultColor })
                    : dispatch(resetTopperColor())
                }
                className="rounded border border-[#F7F3E9]/10 px-2 py-0.5 text-[9.5px] text-[#8BA399] hover:text-[#F7F3E9]"
              >
                Default
              </button>
              <label className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#0B291F]">
                <Pencil className="h-3 w-3 text-[#F7F3E9]/70" />
                <input
                  type="color"
                  disabled={!isOwner}
                  value={topper.color}
                  onChange={(e) =>
                    isSharedMode
                      ? updateSharedTopper({ color: e.target.value })
                      : dispatch(setTopperColor(e.target.value))
                  }
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
            </div>
          </div>

          {/* Size */}
          <label className="block">
            <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
              <span>Size</span>
              <span className="font-mono text-[#F7F3E9]">
                {topper.scale.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.6"
              max="1.6"
              step="0.05"
              disabled={!isOwner}
              value={topper.scale}
              style={{ '--pct': `${getPercent(topper.scale, 0.6, 1.6)}%` }}
              {...sliderHistory}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedTopper({ scale: Number(e.target.value) })
                  : dispatch(setTopperScale(Number(e.target.value)))
              }
              className="ct-range w-full"
            />
          </label>

          {/* Rotation */}
          <label className="block">
            <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
              <span>Rotation</span>
              <span className="font-mono text-[#F7F3E9]">
                {Math.round((topper.rotationY * 180) / Math.PI)}°
              </span>
            </div>
            <input
              type="range"
              min="0"
              max={Math.PI * 2}
              step="0.1"
              disabled={!isOwner}
              value={topper.rotationY}
              style={{
                '--pct': `${getPercent(topper.rotationY, 0, Math.PI * 2)}%`,
              }}
              {...sliderHistory}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedTopper({ rotationY: Number(e.target.value) })
                  : dispatch(setTopperRotation(Number(e.target.value)))
              }
              className="ct-range w-full"
            />
          </label>

          {/* Glow */}
          <label className="block">
            <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
              <span>Glow</span>
              <span className="font-mono text-[#F7F3E9]">
                {topper.glowIntensity.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="2.5"
              step="0.1"
              disabled={!isOwner}
              value={topper.glowIntensity}
              style={{ '--pct': `${getPercent(topper.glowIntensity, 0, 2.5)}%` }}
              {...sliderHistory}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedTopper({ glowIntensity: Number(e.target.value) })
                  : dispatch(setTopperGlow(Number(e.target.value)))
              }
              className="ct-range w-full"
            />
          </label>

          <button
            type="button"
            disabled={!isOwner}
            onClick={() =>
              isSharedMode
                ? updateSharedTopper({ type: 'none' })
                : dispatch(removeTopper())
            }
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove Topper
          </button>
        </div>
      )}
      </div>
    </div>
  );
}
