import {
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Maximize2,
  MoveHorizontal,
  Palette,
  Pencil,
  RotateCcw,
  RotateCw,
  Snowflake,
  TreePine,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  applyTreeStylePreset,
  resetTreeAll,
  resetTreeColor,
  resetTrunkColor,
  selectColorModified,
  selectFrostAmount,
  selectShowTrunk,
  selectTreeColor,
  selectTreeRotation,
  selectTreeScale,
  selectTreeStyleId,
  selectTreeWidthScale,
  selectTrunkColor,
  selectTrunkColorModified,
  setFrostAmount,
  setShowTrunk,
  setTreeColor,
  setTreeRotation,
  setTreeScale,
  setTreeWidthScale,
  setTrunkColor,
  TREE_STYLE_PRESETS,
} from '../../../features/tree/treeSlice';
import { resetOrnamentsAll } from '../../../features/ornaments/ornamentSlice';
import { resetTopperAll } from '../../../features/topper/topperSlice';
import {
  beginHistoryTransaction,
  commitHistoryTransaction,
} from '../../../features/history/personalHistory';
import { useSliderHistory } from '../../../hooks/useSliderHistory';
import { useSharedTreeOwnerConfig } from '../../../hooks/useSharedTreeOwnerConfig';

const FOLIAGE_PRESETS = [
  { label: 'Classic Fir', value: '#176B38' },
  { label: 'Deep Spruce', value: '#0F4C29' },
  { label: 'Blue Pine', value: '#1B5E5A' },
  { label: 'Alpine Sage', value: '#2D6A4F' },
  { label: 'Frosted Pine', value: '#3A7A6A' },
  { label: 'Midnight', value: '#0B2E1A' },
];

const TRUNK_PRESETS = [
  { label: 'Warm Bark', value: '#4E3524' },
  { label: 'Dark Walnut', value: '#342217' },
  { label: 'Cedar', value: '#6A4329' },
  { label: 'Frosted Birch', value: '#7B6D62' },
];

function SectionLabel({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-2 pb-2">
      <Icon className="h-3.5 w-3.5 text-[#D6AD43]" />
      <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#D6AD43]">
        {children}
      </span>
    </div>
  );
}

function Divider() {
  return <div className="my-3.5 h-px bg-[#F7F3E9]/8" />;
}

export default function CreateTreePanel({
  onCollapse,
  sharedTree = null,
  isMobileCompact = false,
  onExpandMobile = null,
}) {
  const dispatch = useAppDispatch();
  const reduxStyleId = useAppSelector(selectTreeStyleId);
  const reduxColor = useAppSelector(selectTreeColor);
  const reduxColorModified = useAppSelector(selectColorModified);
  const reduxTrunkColor = useAppSelector(selectTrunkColor);
  const reduxTrunkColorModified = useAppSelector(selectTrunkColorModified);
  const reduxScale = useAppSelector(selectTreeScale);
  const reduxWidthScale = useAppSelector(selectTreeWidthScale);
  const reduxFrostAmount = useAppSelector(selectFrostAmount);
  const reduxShowTrunk = useAppSelector(selectShowTrunk);
  const reduxRotationY = useAppSelector(selectTreeRotation);

  const { isSharedMode, isOwner, updateSharedConfig: syncSharedConfig } =
    useSharedTreeOwnerConfig(sharedTree);
  const sharedConfig = sharedTree?.treeConfiguration || {};
  const sliderHistory = useSliderHistory(isSharedMode);

  const styleId = isSharedMode ? sharedConfig.styleId || 'classic' : reduxStyleId;
  const color = isSharedMode ? sharedConfig.foliageColor || '#176B38' : reduxColor;
  const colorModified = isSharedMode
    ? Boolean(sharedConfig.colorModified)
    : reduxColorModified;
  const trunkColor = isSharedMode
    ? sharedConfig.trunkColor || '#4E3524'
    : reduxTrunkColor;
  const trunkColorModified = isSharedMode
    ? (sharedConfig.trunkColorModified ?? Boolean(sharedConfig.trunkColor))
    : reduxTrunkColorModified;
  const scale = isSharedMode ? (sharedConfig.scale ?? 1) : reduxScale;
  const widthScale = isSharedMode
    ? (sharedConfig.widthScale ?? 1)
    : reduxWidthScale;
  const frostAmount = isSharedMode
    ? (sharedConfig.frostAmount ?? 0)
    : reduxFrostAmount;
  const showTrunk = isSharedMode
    ? (sharedConfig.showTrunk ?? true)
    : reduxShowTrunk;
  const rotationY = isSharedMode
    ? (sharedConfig.rotationY ?? 0)
    : reduxRotationY;

  const updateSharedConfig = (patch) => {
    if (!isSharedMode || !isOwner) return;
    syncSharedConfig(
      { treeConfiguration: { ...sharedConfig, ...patch } },
      { debounceMs: 280 }
    );
  };

  const scalePct = Math.round(((scale - 0.65) / (1.35 - 0.65)) * 100);
  const widthPct = Math.round(((widthScale - 0.72) / (1.2 - 0.72)) * 100);
  const frostPct = Math.round(frostAmount * 100);
  const rotationPct = Math.round((rotationY / (Math.PI * 2)) * 100);
  const rotationDeg = Math.round((rotationY * 180) / Math.PI);

  return (
    <div className="p-4 sm:p-5">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-2 border-b border-[#F7F3E9]/8 pb-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold leading-tight text-[#F7F3E9]">
            Tree Studio
          </h2>
          <p className="mt-0.5 text-[10.5px] text-[#8BA399]">
            Style presets, colors, proportions &amp; snow.
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!isOwner}
            onClick={() => {
              if (isSharedMode) {
                const classic = TREE_STYLE_PRESETS['classic-tree'];
                updateSharedConfig({
                  styleId: 'classic-tree',
                  foliageColor: classic.color,
                  colorModified: false,
                  frostAmount: classic.frostAmount,
                  scale: 1,
                  widthScale: classic.widthScale,
                  trunkColor: classic.trunkColor,
                  trunkColorModified: false,
                  showTrunk: true,
                  rotationY: 0,
                });
                return;
              }
              dispatch(beginHistoryTransaction());
              dispatch(resetTreeAll());
              dispatch(resetOrnamentsAll());
              dispatch(resetTopperAll());
              dispatch(commitHistoryTransaction());
            }}
            title="Reset all tree settings"
            aria-label="Reset all tree settings"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] transition-colors hover:bg-white/5 hover:text-[#D6AD43] disabled:pointer-events-none disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse panel"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] transition-colors hover:bg-white/5 hover:text-[#F7F3E9]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {isSharedMode && !isOwner && (
        <div className="mb-3 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200/90">
          Read-only: Only <span className="font-semibold text-amber-100">{sharedTree.ownerName}</span> can edit the base tree settings.
        </div>
      )}

      <div className={!isOwner ? 'pointer-events-none opacity-55' : ''}>
      {/* ── Tree Style Presets ─────────────────── */}
      <section>
        <SectionLabel icon={TreePine}>Tree Style Preset</SectionLabel>
        <div className="grid grid-cols-3 gap-1.5">
          {Object.entries(TREE_STYLE_PRESETS).map(([id, preset]) => {
            const active = styleId === id;
            return (
              <button
                key={id}
                type="button"
                disabled={!isOwner}
                onClick={() =>
                  isSharedMode
                    ? updateSharedConfig({
                        styleId: id,
                        foliageColor: preset.color,
                        colorModified: id !== 'classic-tree',
                        frostAmount: preset.frostAmount,
                        scale: preset.scale ?? scale ?? 1,
                        widthScale: preset.widthScale,
                      })
                    : dispatch(applyTreeStylePreset(id))
                }
                className={`rounded-lg border px-2 py-1.5 text-[10.5px] font-medium transition-all ${
                  active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/18 text-[#F7F3E9]'
                    : 'border-[#F7F3E9]/10 bg-[#0B291F]/60 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      <Divider />

      {/* ── Foliage Color ──────────────────────── */}
      <section>
        <div className="flex items-center justify-between pb-2">
          <div className="flex items-center gap-2">
            <Palette className="h-3.5 w-3.5 text-[#D6AD43]" />
            <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#D6AD43]">
              Foliage Color
            </span>
          </div>
          <button
            type="button"
            disabled={!isOwner}
            onClick={() =>
              isSharedMode
                ? updateSharedConfig({
                    foliageColor: '#176B38',
                    colorModified: false,
                  })
                : dispatch(resetTreeColor())
            }
            className={`rounded-md border px-2 py-0.5 text-[9.5px] font-medium transition-all ${
              !colorModified
                ? 'border-[#D6AD43]/55 bg-[#D6AD43]/15 text-[#D6AD43]'
                : 'border-[#F7F3E9]/10 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
            }`}
          >
            Original GLB
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {FOLIAGE_PRESETS.map((preset) => {
            const active =
              colorModified &&
              color.toLowerCase() === preset.value.toLowerCase();
            return (
              <button
                key={preset.value}
                type="button"
                disabled={!isOwner}
                title={preset.label}
                aria-label={`Set foliage color to ${preset.label}`}
                onClick={() =>
                  isSharedMode
                    ? updateSharedConfig({
                        foliageColor: preset.value,
                        colorModified: true,
                      })
                    : dispatch(setTreeColor(preset.value))
                }
                className={`h-7 w-7 rounded-md transition-all hover:scale-110 ${
                  active
                    ? 'scale-105 ring-2 ring-[#D6AD43] ring-offset-2 ring-offset-[#071C16]'
                    : 'ring-1 ring-white/15'
                }`}
                style={{ backgroundColor: preset.value }}
              />
            );
          })}

          <label
            title="Custom foliage color"
            className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-[#F7F3E9]/20 bg-[#0B291F] hover:border-[#D6AD43]/60"
          >
            <Pencil className="h-3 w-3 text-[#F7F3E9]/70" />
            <input
              type="color"
              disabled={!isOwner}
              aria-label="Custom foliage color"
              value={color}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedConfig({
                      foliageColor: e.target.value,
                      colorModified: true,
                    })
                  : dispatch(setTreeColor(e.target.value))
              }
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>
      </section>

      <Divider />

      {/* ── Snow / Frost Appearance ────────────── */}
      <section>
        <SectionLabel icon={Snowflake}>Snow &amp; Frost</SectionLabel>
        <div className="flex items-center gap-2.5">
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            disabled={!isOwner}
            value={frostAmount}
            aria-label="Snow frost amount"
            {...sliderHistory}
            onChange={(e) =>
              isSharedMode
                ? updateSharedConfig({ frostAmount: Number(e.target.value) })
                : dispatch(setFrostAmount(Number(e.target.value)))
            }
            className="ct-range flex-1"
            style={{ '--pct': `${frostPct}%` }}
          />
          <span className="w-10 rounded-md border border-[#D6AD43]/25 bg-[#0B291F] py-0.5 text-center font-mono text-[10px] text-[#F7F3E9]/85">
            {frostPct}%
          </span>
        </div>
      </section>

      {isMobileCompact ? (
        <div className="pt-3.5">
          <button
            type="button"
            onClick={() => onExpandMobile?.()}
            className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-[#D6AD43]/30 bg-[#0B291F]/80 px-3.5 py-2 text-left text-[11px] font-medium text-[#F5D78E] transition-colors hover:border-[#D6AD43]"
          >
            <span>More controls (Scale, Width, Trunk, Rotation)</span>
            <ChevronUp className="h-4 w-4 shrink-0 text-[#D6AD43]" />
          </button>
        </div>
      ) : (
        <>
          <Divider />

          {/* ── Scale & Proportions ────────────────── */}
      <section className="space-y-3">
        <div>
          <SectionLabel icon={Maximize2}>Tree Scale</SectionLabel>
          <div className="flex items-center gap-2.5">
            <input
              type="range"
              min="0.65"
              max="1.35"
              step="0.05"
              disabled={!isOwner}
              value={scale}
              aria-label="Tree scale"
              {...sliderHistory}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedConfig({ scale: Number(e.target.value) })
                  : dispatch(setTreeScale(Number(e.target.value)))
              }
              className="ct-range flex-1"
              style={{ '--pct': `${scalePct}%` }}
            />
            <span className="w-10 rounded-md border border-[#D6AD43]/25 bg-[#0B291F] py-0.5 text-center font-mono text-[10px] text-[#F7F3E9]/85">
              {scale.toFixed(2)}
            </span>
          </div>
        </div>

        <div>
          <SectionLabel icon={MoveHorizontal}>Tree Width</SectionLabel>
          <div className="flex items-center gap-2.5">
            <input
              type="range"
              min="0.72"
              max="1.2"
              step="0.02"
              disabled={!isOwner}
              value={widthScale}
              aria-label="Tree width proportion"
              {...sliderHistory}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedConfig({ widthScale: Number(e.target.value) })
                  : dispatch(setTreeWidthScale(Number(e.target.value)))
              }
              className="ct-range flex-1"
              style={{ '--pct': `${widthPct}%` }}
            />
            <span className="w-10 rounded-md border border-[#D6AD43]/25 bg-[#0B291F] py-0.5 text-center font-mono text-[10px] text-[#F7F3E9]/85">
              {widthScale.toFixed(2)}
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <RotateCw className="h-3.5 w-3.5 text-[#D6AD43]" />
              <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#D6AD43]">
                Tree Rotation
              </span>
            </div>
            {rotationDeg !== 0 && (
              <button
                type="button"
                disabled={!isOwner}
                onClick={() =>
                  isSharedMode
                    ? updateSharedConfig({ rotationY: 0 })
                    : dispatch(setTreeRotation(0))
                }
                className="rounded-md border border-[#F7F3E9]/10 px-2 py-0.5 text-[9.5px] font-medium text-[#8BA399] transition-colors hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]"
              >
                0°
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <input
              type="range"
              min="0"
              max={Math.PI * 2}
              step="0.05"
              disabled={!isOwner}
              value={rotationY}
              aria-label="Tree rotation"
              {...sliderHistory}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedConfig({ rotationY: Number(e.target.value) })
                  : dispatch(setTreeRotation(Number(e.target.value)))
              }
              className="ct-range flex-1"
              style={{ '--pct': `${rotationPct}%` }}
            />
            <span className="w-10 rounded-md border border-[#D6AD43]/25 bg-[#0B291F] py-0.5 text-center font-mono text-[10px] text-[#F7F3E9]/85">
              {rotationDeg}°
            </span>
          </div>
        </div>
      </section>

      <Divider />

      {/* ── Trunk Color & Visibility ───────────── */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {showTrunk ? (
              <Eye className="h-3.5 w-3.5 text-[#D6AD43]" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-[#D6AD43]" />
            )}
            <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#D6AD43]">
              Trunk
            </span>
          </div>
          <button
            type="button"
            disabled={!isOwner}
            onClick={() =>
              isSharedMode
                ? updateSharedConfig({
                    trunkColor: undefined,
                    trunkColorModified: false,
                  })
                : dispatch(resetTrunkColor())
            }
            className={`rounded-md border px-2 py-0.5 text-[9.5px] font-medium transition-all ${
              !trunkColorModified
                ? 'border-[#D6AD43]/55 bg-[#D6AD43]/15 text-[#D6AD43]'
                : 'border-[#F7F3E9]/10 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
            }`}
          >
            Original
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {TRUNK_PRESETS.map((preset) => {
            const active =
              trunkColorModified &&
              trunkColor.toLowerCase() === preset.value.toLowerCase();
            return (
              <button
                key={preset.value}
                type="button"
                disabled={!isOwner}
                title={preset.label}
                aria-label={`Set trunk color to ${preset.label}`}
                onClick={() =>
                  isSharedMode
                    ? updateSharedConfig({
                        trunkColor: preset.value,
                        trunkColorModified: true,
                      })
                    : dispatch(setTrunkColor(preset.value))
                }
                className={`h-6 w-6 rounded-md transition-all hover:scale-110 ${
                  active
                    ? 'scale-105 ring-2 ring-[#D6AD43] ring-offset-2 ring-offset-[#071C16]'
                    : 'ring-1 ring-white/15'
                }`}
                style={{ backgroundColor: preset.value }}
              />
            );
          })}
          <label
            title="Custom trunk color"
            className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-[#F7F3E9]/20 bg-[#0B291F] hover:border-[#D6AD43]/60"
          >
            <Pencil className="h-2.5 w-2.5 text-[#F7F3E9]/70" />
            <input
              type="color"
              disabled={!isOwner}
              aria-label="Custom trunk color"
              value={trunkColor}
              onChange={(e) =>
                isSharedMode
                  ? updateSharedConfig({
                      trunkColor: e.target.value,
                      trunkColorModified: true,
                    })
                  : dispatch(setTrunkColor(e.target.value))
              }
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={!isOwner}
          onClick={() =>
            isSharedMode
              ? updateSharedConfig({ showTrunk: !showTrunk })
              : dispatch(setShowTrunk(!showTrunk))
          }
          aria-pressed={showTrunk}
          className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2 transition-all ${
            showTrunk
              ? 'border-[#D6AD43]/35 bg-[#D6AD43]/10 text-[#F7F3E9]'
              : 'border-[#F7F3E9]/10 text-[#8BA399]'
          }`}
        >
          <span className="text-[11px] font-medium">
            {showTrunk ? 'Trunk Visible' : 'Trunk Hidden'}
          </span>
          <div
            className={`relative h-4.5 w-8 rounded-full transition-colors ${
              showTrunk ? 'bg-[#D6AD43]' : 'bg-[#F7F3E9]/15'
            }`}
          >
            <div
              className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-[#071C16] transition-transform ${
                showTrunk ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </div>
        </button>
      </section>
        </>
      )}
      </div>
    </div>
  );
}
