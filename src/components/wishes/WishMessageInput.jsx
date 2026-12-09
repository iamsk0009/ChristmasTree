import { WISH_MAX_LENGTH, WISH_MIN_LENGTH } from '../../utils/wishHelpers';

export default function WishMessageInput({
  value,
  onChange,
  error,
}) {
  const trimmedLength = value.trim().length;
  const rawLength = value.length;
  const overLimit = rawLength > WISH_MAX_LENGTH;

  return (
    <div className="space-y-2">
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
                ? 'text-[#B8CEC4]'
                : 'text-[#8BA399]/80'
          }`}
        >
          {rawLength}/{WISH_MAX_LENGTH}
        </span>
      </div>

      {/* Translucent emerald glass writing desk */}
      <div
        className={`relative overflow-hidden rounded-2xl border transition-all ${
          error
            ? 'border-rose-400/70 bg-[#2A1016]/35'
            : 'border-[#CBDCD3]/16 bg-gradient-to-br from-[#0A4A38]/40 via-[#042B22]/48 to-[#05332D]/42 focus-within:border-[#D6AD43]/55 focus-within:shadow-[0_0_0_1px_rgba(214,173,67,0.2),inset_0_1px_0_rgba(255,255,255,0.12)]'
        } shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_28px_rgba(0,0,0,0.2)]`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-[#D6AD43]/45 to-transparent"
        />

        <textarea
          id="wish-message-textarea"
          rows={5}
          value={value}
          maxLength={WISH_MAX_LENGTH + 20}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Write something special for this Christmas..."
          className="w-full resize-none bg-transparent px-4 py-3.5 font-editorial text-base leading-relaxed text-[#F7F3E9] placeholder-[#9BB4A9]/65 focus:outline-none sm:px-5 sm:py-4 sm:text-[17px]"
        />
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      ) : (
        <p className="text-[11px] text-[#9BB4A9]">
          Minimum {WISH_MIN_LENGTH} characters · Sealed until December 25.
        </p>
      )}
    </div>
  );
}
