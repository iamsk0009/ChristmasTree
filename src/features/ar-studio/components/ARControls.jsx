import {
  Anchor,
  Camera,
  Check,
  Hand,
  Maximize2,
  Move,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import ARNotification from './ARNotification.jsx';

export default function ARControls({
  isPlaced,
  placementMode = 'none',
  isSurfaceDetected = false,
  transformMode,
  onChangeMode,
  onEnterManualPlacement,
  onConfirmManualPlacement,
  onAnchorToSurface,
  onResetPosition,
  onResetRotation,
  onResetScale,
  onRemoveTree,
  onCaptureSnapshot,
  onExitAR,
  statusMessage,
  notification,
  onDismissNotification,
  errorMessage,
  heightMeters,
  diagnostics = null,
}) {
  const modes = [
    { id: 'move', label: 'Move', Icon: Move },
    { id: 'rotate', label: 'Rotate', Icon: RotateCw },
    { id: 'scale', label: 'Scale', Icon: Maximize2 },
  ];

  const isManualMode =
    placementMode === 'manual_editing' || placementMode === 'manual_placed';
  const isPreviewMode = placementMode === 'preview';

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex flex-col justify-between p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
      {/* Top Status & Exit Bar (no backdrop-blur inside WebXR dom-overlay to avoid GPU stalls) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="pointer-events-auto max-w-[75%] rounded-2xl border border-[#D6AD43]/40 bg-[#041512]/92 px-3.5 py-2 text-xs text-[#FAF7F0] shadow-lg">
            <p className="font-semibold text-[#F5D78E]">
              {statusMessage || 'Your Christmas tree is ready!'}
            </p>
            {isPlaced && (
              <p className="mt-0.5 text-[10.5px] text-[#B7CBC3]">
                Height: {heightMeters.toFixed(2)}m ·{' '}
                {placementMode === 'surface_placed'
                  ? 'Surface anchored'
                  : isManualMode
                    ? 'Virtual preview (no surface anchor)'
                    : 'Camera preview'}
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
            <span>Hit {diagnostics.hitTestMs}ms</span>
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

        {/* Lightweight In-App AR Notification */}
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

      {/* Bottom Controls */}
      <div className="pointer-events-auto mx-auto flex w-full max-w-md flex-col gap-2 rounded-3xl border border-[#D6AD43]/35 bg-[#041512]/94 p-3 shadow-2xl">
        {/* Placement Mode Actions */}
        {(isPreviewMode ||
          placementMode === 'removed' ||
          placementMode === 'manual_editing' ||
          (isManualMode && isSurfaceDetected)) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(isPreviewMode || placementMode === 'removed') && (
              <button
                type="button"
                onClick={onEnterManualPlacement}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#D6AD43]/50 bg-[#0B291F] px-3 py-2 text-[11.5px] font-semibold text-[#F5D78E] hover:bg-[#D6AD43]/15"
              >
                <Hand className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>Place Manually</span>
              </button>
            )}

            {placementMode === 'manual_editing' && (
              <button
                type="button"
                onClick={onConfirmManualPlacement}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D6AD43] px-3 py-2 text-[11.5px] font-semibold text-[#061812]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Confirm Position</span>
              </button>
            )}

            {isSurfaceDetected && placementMode !== 'surface_placed' && (
              <button
                type="button"
                onClick={onAnchorToSurface}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C35C] to-[#D6AD43] px-3 py-2 text-[11.5px] font-semibold text-[#061812]"
              >
                <Anchor className="h-3.5 w-3.5" />
                <span>
                  {isManualMode ? 'Switch to Surface' : 'Place on Surface'}
                </span>
              </button>
            )}
          </div>
        )}

        {isPlaced && (
          <>
            {/* Primary Transform Modes */}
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

            {/* Secondary Reset & Remove Row */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#FAF7F0]/10 pt-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={onResetPosition}
                  className="rounded-lg border border-[#FAF7F0]/12 bg-white/5 px-2.5 py-1 text-[10.5px] text-[#FAF7F0]/80"
                >
                  Reset Pos
                </button>
                <button
                  type="button"
                  onClick={onResetRotation}
                  className="rounded-lg border border-[#FAF7F0]/12 bg-white/5 px-2.5 py-1 text-[10.5px] text-[#FAF7F0]/80"
                >
                  Reset Rot
                </button>
                <button
                  type="button"
                  onClick={onResetScale}
                  className="rounded-lg border border-[#FAF7F0]/12 bg-white/5 px-2.5 py-1 text-[10.5px] text-[#FAF7F0]/80"
                >
                  Reset Scale
                </button>
              </div>

              <button
                type="button"
                onClick={onRemoveTree}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-medium text-rose-200"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
