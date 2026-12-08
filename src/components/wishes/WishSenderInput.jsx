import { EyeOff, User } from 'lucide-react';
import { SENDER_NAME_MAX_LENGTH } from '../../utils/wishHelpers';

export default function WishSenderInput({
  senderName,
  onSenderNameChange,
  isAnonymous,
  onAnonymousChange,
  error,
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label
          htmlFor="wish-sender-input"
          className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]"
        >
          From
        </label>

        <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-full border border-[#F7F3E9]/15 bg-[#051816]/85 px-3 py-1 text-xs text-[#F7F3E9]/90 transition-colors hover:border-[#D6AD43]/45">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => onAnonymousChange(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[#D6AD43]"
          />
          <EyeOff className="h-3.5 w-3.5 text-[#D6AD43]" />
          <span>Hide my name</span>
        </label>
      </div>

      <div className="relative">
        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8BA399]" />
        <input
          id="wish-sender-input"
          type="text"
          value={isAnonymous ? 'Anonymous' : senderName}
          disabled={isAnonymous}
          maxLength={SENDER_NAME_MAX_LENGTH}
          onChange={(e) => onSenderNameChange(e.target.value)}
          placeholder="Your name (e.g. Maya)"
          className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-base transition-colors focus:outline-none sm:text-sm ${
            isAnonymous
              ? 'cursor-not-allowed border-[#F7F3E9]/10 bg-[#051816]/50 text-[#8BA399]'
              : error
                ? 'border-rose-400/70 bg-[#051816]/90 text-[#F7F3E9]'
                : 'border-[#F7F3E9]/15 bg-[#051816]/90 text-[#F7F3E9] focus:border-[#D6AD43]'
          }`}
        />
      </div>

      {error && !isAnonymous && (
        <p role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
