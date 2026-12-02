import {
  Camera,
  Maximize2,
  Move,
  RotateCcw,
  RotateCw,
  Trash2,
  TreePine,
  X,
} from 'lucide-react';
import ARNotification from './ARNotification.jsx';
import {
  MAX_AR_SIZE_PERCENT,
  MIN_AR_SIZE_PERCENT,
} from '../hooks/useARPlacement.js';

export default function ARControls({
  isTreeVisible,
  isRemoved,
  transformMode,
  sizePercent = 100,
  rotationDeg = 0,
  onChangeMode,
  onChangeSizePercent,
  onCommitSizePercent,
  onChangeRotationDeg,
  onCommitRotationDeg,
  onResetPosition,
  onResetRotation,
  onResetScale,
  onResetAll,
  onRemoveTree,
  onRestoreTree,
  onCaptureSnapshot,
  onExitAR,
  statusMessage,
  notification,
  onDismissNotification,
  errorMessage,
  diagnostics = null,
}) {
  const modes = [
    { id: 'move', label: 'Move', Icon: Move },
    { id: 'rotate', label: 'Rotate', Icon: RotateCw },
    { id: 'scale', label: 'Scale', Icon: Maximize2 },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex flex-col justify-between p-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
      {/* Top Bar + Notification (no backdrop-blur inside WebXR dom-overlay) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto max-w-[74%] rounded-2xl border border-[#D6AD43]/40 bg-[#041512]/92 px-3.5 py-2 text-xs text-[#FAF7F0] shadow-lg">
            <p className="font-semibold text-[#F5D78E]">
              {statusMessage || 'AR Camera Preview'}
            </p>
            {isTreeVisible && (
              <p className="mt-0.5 text-[10.5px] text-[#B7CBC3]">
                Size {sizePercent}% · Rotation {rotationDeg}°
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onExitAR}
            aria-label="Exit AR"
            className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-[#FAF7F0]/25 bg-[#041512]/92 px-3.5 text-xs font-semibold text-[#FAF7F0] shadow-lg hover:border-[#D6AD43]"
          >
            <X className="h-4 w-4 text-[#D6AD43]" />
            <span>Exit AR</span>
          </button>
        </div>

        {/* Throttled WebXR Diagnostics Strip */}
        {diagnostics && (
          <div className="pointer-events-none self-start rounded-xl border border-[#D6AD43]/25 bg-[#031012]/88 px-2.5 py-1 font-mono text-[9.5px] leading-relaxed text-[#B7CBC3]">
            <span>{diagnostics.fps} FPS</span>
            {' · '}
            <span>XR {diagnostics.xrFrameMs}ms</span>
            {' · '}
            <span>Load {diagnostics.modelLoadMs}ms</span>
            {' · '}
            <span>{diagnostics.triangles.toLocaleString()} tris</span>
            {' · '}
            <span>{diagnostics.drawCalls} calls</span>
            {' · '}
            <span className="text-[#F5D78E]">{diagnostics.profile}</span>
          </div>
        )}

        <ARNotification
          notification={notification}
          onDismiss={onDismissNotification}
        />
      </div>

      {/* Persistent Session Error */}
      <div className="mx-auto flex max-w-sm flex-col gap-2 text-center">
        {errorMessage && (
          <div
            role="alert"
            className="pointer-events-auto rounded-xl border border-rose-400/45 bg-rose-950/92 px-3.5 py-2 text-xs text-rose-100 shadow-lg"
          >
            {errorMessage}
          </div>
        )}
      </div>

      {/* Compact Bottom AR Preview Control Panel */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-md flex-col gap-2.5 rounded-3xl border border-[#D6AD43]/35 bg-[#041512]/94 p-3 shadow-2xl">
        {isRemoved ? (
          <button
            type="button"
            onClick={onRestoreTree}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C35C] to-[#D6AD43] px-4 py-2.5 text-xs font-semibold text-[#061812] shadow-md"
          >
            <TreePine className="h-4 w-4" />
            <span>Restore Tree</span>
          </button>
        ) : (
          isTreeVisible && (
            <>
              {/* Gesture Mode & Photo Row */}
              <div className="grid grid-cols-4 gap-1.5">
                {modes.map(({ id, label, Icon }) => {
                  const active = transformMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeMode(id)}
                      className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#D6AD43] text-[#061812]'
                          : 'border border-[#FAF7F0]/15 bg-white/5 text-[#FAF7F0]/85'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={onCaptureSnapshot}
                  className="flex items-center justify-center gap-1 rounded-xl border border-[#D6AD43]/40 bg-[#0B291F] py-2 text-[11px] font-semibold text-[#F5D78E]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Photo</span>
                </button>
              </div>

              {/* Synchronized Size & Rotation Sliders */}
              <div className="grid grid-cols-1 gap-2 border-t border-[#FAF7F0]/10 pt-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-medium text-[#B7CBC3]">Size</span>
                    <span className="font-mono font-semibold text-[#F5D78E]">
                      {sizePercent}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={MIN_AR_SIZE_PERCENT}
                    max={MAX_AR_SIZE_PERCENT}
                    step={1}
                    value={sizePercent}
                    aria-label="Tree size percentage"
                    style={{
                      '--pct': `${((sizePercent - MIN_AR_SIZE_PERCENT) / (MAX_AR_SIZE_PERCENT - MIN_AR_SIZE_PERCENT)) * 100}%`,
                    }}
                    onChange={(e) => onChangeSizePercent(Number(e.target.value))}
                    onPointerUp={onCommitSizePercent}
                    onTouchEnd={onCommitSizePercent}
                    className="ct-range w-full"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-medium text-[#B7CBC3]">Rotation</span>
                    <span className="font-mono font-semibold text-[#F5D78E]">
                      {rotationDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={1}
                    value={rotationDeg}
                    aria-label="Tree rotation angle"
                    style={{ '--pct': `${(rotationDeg / 360) * 100}%` }}
                    onChange={(e) => onChangeRotationDeg(Number(e.target.value))}
                    onPointerUp={onCommitRotationDeg}
                    onTouchEnd={onCommitRotationDeg}
                    className="ct-range w-full"
                  />
                </label>
              </div>

              {/* Reset & Remove Row */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#FAF7F0]/10 pt-2">
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={onResetPosition}
                    className="rounded-lg border border-[#FAF7F0]/12 bg-white/5 px-2 py-1 text-[10px] text-[#FAF7F0]/85"
                  >
                    Reset Pos
                  </button>
                  <button
                    type="button"
                    onClick={onResetRotation}
                    className="rounded-lg border border-[#FAF7F0]/12 bg-white/5 px-2 py-1 text-[10px] text-[#FAF7F0]/85"
                  >
                    Reset Rot
                  </button>
                  <button
                    type="button"
                    onClick={onResetScale}
                    className="rounded-lg border border-[#FAF7F0]/12 bg-white/5 px-2 py-1 text-[10px] text-[#FAF7F0]/85"
                  >
                    Reset Scale
                  </button>
                  <button
                    type="button"
                    onClick={onResetAll}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D6AD43]/35 bg-[#0B291F] px-2 py-1 text-[10px] font-medium text-[#F5D78E]"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>Reset All</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onRemoveTree}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[10px] font-medium text-rose-200"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remove</span>
                </button>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
