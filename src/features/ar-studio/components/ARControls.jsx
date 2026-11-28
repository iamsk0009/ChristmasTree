import {
  Camera,
  Maximize2,
  Move,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';

export default function ARControls({
  isPlaced,
  transformMode,
  onChangeMode,
  onResetPosition,
  onResetRotation,
  onResetScale,
  onRemoveTree,
  onCaptureSnapshot,
  onExitAR,
  statusMessage,
  errorMessage,
  snapshotNotice,
  heightMeters,
}) {
  const modes = [
    { id: 'move', label: 'Move', Icon: Move },
    { id: 'rotate', label: 'Rotate', Icon: RotateCw },
    { id: 'scale', label: 'Scale', Icon: Maximize2 },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex flex-col justify-between p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))]">
      {/* Top Status & Exit Bar */}
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto max-w-[75%] rounded-2xl border border-[#D6AD43]/40 bg-[#041512]/82 px-3.5 py-2 text-xs text-[#FAF7F0] shadow-lg backdrop-blur-md">
          <p className="font-semibold text-[#F5D78E]">
            {statusMessage || 'Move phone slowly to detect floor'}
          </p>
          {isPlaced && (
            <p className="mt-0.5 text-[10.5px] text-[#B7CBC3]">
              Height: {heightMeters.toFixed(2)}m · Pinch to resize, twist to rotate
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onExitAR}
          aria-label="Exit AR"
          className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-[#FAF7F0]/20 bg-[#041512]/85 px-3.5 text-xs font-semibold text-[#FAF7F0] shadow-lg backdrop-blur-md hover:border-[#D6AD43]"
        >
          <X className="h-4 w-4 text-[#D6AD43]" />
          <span>Exit AR</span>
        </button>
      </div>

      {/* Feedback Alerts */}
      <div className="mx-auto flex max-w-sm flex-col gap-2 text-center">
        {errorMessage && (
          <div className="pointer-events-auto rounded-xl border border-rose-400/40 bg-rose-950/80 px-3.5 py-2 text-xs text-rose-100 shadow-lg backdrop-blur-md">
            {errorMessage}
          </div>
        )}
        {snapshotNotice && (
          <div className="pointer-events-auto rounded-xl border border-[#D6AD43]/40 bg-[#041512]/90 px-3.5 py-2 text-[11px] text-[#F5D78E] shadow-lg backdrop-blur-md">
            {snapshotNotice}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      {isPlaced && (
        <div className="pointer-events-auto mx-auto flex w-full max-w-md flex-col gap-2 rounded-3xl border border-[#D6AD43]/35 bg-[#041512]/88 p-3 shadow-2xl backdrop-blur-xl">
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
        </div>
      )}
    </div>
  );
}
