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
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="wish-sender-input"
          className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]"
        >
          From
        </label>

        <label
          className={`inline-flex cursor-pointer select-none items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
            isAnonymous
              ? 'ct-wishes-glass-control-active text-[#F5D78E]'
              : 'ct-wishes-glass-control text-[#D8E7E0] hover:border-[#D6AD43]/35 hover:text-[#F7F3E9]'
          }`}
        >
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => onAnonymousChange(e.target.checked)}
            className="sr-only"
          />
          <span
            aria-hidden="true"
            className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
              isAnonymous
                ? 'border-[#D6AD43] bg-[#D6AD43] text-[#061812]'
                : 'border-[#CBDCD3]/35 bg-white/[0.04]'
            }`}
          >
            {isAnonymous && <span className="h-1.5 w-1.5 rounded-full bg-[#061812]" />}
          </span>
          <EyeOff className="h-3.5 w-3.5 text-[#D6AD43]" />
          <span>Hide my name</span>
        </label>
      </div>

      <div className="relative">
        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BB4A9]" />
        <input
          id="wish-sender-input"
          type="text"
          value={isAnonymous ? 'Anonymous' : senderName}
          disabled={isAnonymous}
          maxLength={SENDER_NAME_MAX_LENGTH}
          onChange={(e) => onSenderNameChange(e.target.value)}
          placeholder="Your name (e.g. Maya)"
          className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-base transition-all focus:outline-none sm:text-sm ${
            isAnonymous
              ? 'cursor-not-allowed border-[#CBDCD3]/10 bg-[#04231B]/35 text-[#8BA399] opacity-75'
              : error
                ? 'border-rose-400/70 bg-[#2A1016]/35 text-[#F7F3E9]'
                : 'border-[#CBDCD3]/16 bg-[#04231B]/45 text-[#F7F3E9] placeholder-[#9BB4A9]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:border-[#D6AD43]/55 focus:bg-[#042A20]/55'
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
