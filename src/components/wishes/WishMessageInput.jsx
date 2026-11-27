import { ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import { WISH_MAX_LENGTH, WISH_MIN_LENGTH } from '../../utils/wishHelpers';
import OrnamentVisual from './OrnamentVisual';

export default function WishMessageInput({
  value,
  onChange,
  error,
  ornamentId = null,
}) {
  const trimmedLength = value.trim().length;
  const rawLength = value.length;
  const overLimit = rawLength > WISH_MAX_LENGTH;
  const ornament = ornamentId
    ? ORNAMENT_ITEMS.find((item) => item.id === ornamentId) || null
    : null;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label
          htmlFor="wish-message-textarea"
          className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]"
        >
          Your Christmas Wish
        </label>
        <span
          className={`font-mono text-[11px] ${
            overLimit
              ? 'text-rose-400'
              : trimmedLength >= WISH_MIN_LENGTH
                ? 'text-[#8BA399]'
                : 'text-[#8BA399]/75'
          }`}
        >
          {rawLength}/{WISH_MAX_LENGTH}
        </span>
      </div>

      {/* Warm ivory ruled letter-paper surface (outer wrapper reserves room so sticker is never clipped) */}
      <div className={ornament ? 'pr-3 pt-3 sm:pr-4 sm:pt-4' : ''}>
        <div
          className={`relative rounded-2xl border transition-colors ${
            error
              ? 'border-rose-400/75 bg-[#FAF4E8]'
              : 'border-[#D6AD43]/45 bg-[#FBF6EC] focus-within:border-[#D6AD43]'
          } shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_14px_32px_rgba(0,0,0,0.28)]`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none h-1.5 w-full rounded-t-2xl bg-gradient-to-r from-[#8B1E24] via-[#D6AD43] to-[#14532D] opacity-90"
          />

          {/* Top-right bare ornament sticker peeking ~30% past top/right paper edges */}
          {ornament && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-3 -top-3.5 z-10 rotate-6 sm:-right-4 sm:-top-4"
            >
              <OrnamentVisual
                ornamentId={ornament.id}
                size={52}
                className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.28)] sm:h-15 sm:w-15"
              />
            </div>
          )}

          <textarea
            id="wish-message-textarea"
            rows={5}
            value={value}
            maxLength={WISH_MAX_LENGTH + 20}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Write something special for this Christmas..."
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(180, 155, 108, 0.22) 31px, rgba(180, 155, 108, 0.22) 32px)',
              backgroundAttachment: 'local',
              backgroundPosition: '0 16px',
            }}
            className={`w-full resize-none rounded-b-2xl bg-transparent py-4 pl-5 font-editorial text-base leading-[32px] text-[#1A2421] placeholder-[#8A806E] focus:outline-none sm:text-[17px] ${
              ornament ? 'pr-12 sm:pr-14' : 'pr-5'
            }`}
          />
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      ) : (
        <p className="text-[11px] text-[#8BA399]">
          Minimum {WISH_MIN_LENGTH} characters · Sealed until December 25.
        </p>
      )}
    </div>
  );
}
