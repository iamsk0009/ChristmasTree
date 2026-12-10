import { Lock, Sparkles, Users } from 'lucide-react';
import {
  formatRevealCountdown,
  formatRevealDateLabel,
  getNextChristmasRevealAt,
} from '../../utils/christmasReveal';

export default function WishRevealStatus({
  status = 'locked',
  revealAt = null,
  showPrivacyNote = false,
  compact = false,
}) {
  const revealed = status === 'revealed';
  const effectiveRevealAt = revealAt || getNextChristmasRevealAt();
  const dateLabel = formatRevealDateLabel(effectiveRevealAt);
  const countdown = formatRevealCountdown(effectiveRevealAt);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide ${
            revealed
              ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
              : 'border-[#D6AD43]/40 bg-[#D6AD43]/12 text-[#F5D78E]'
          }`}
        >
          {revealed ? (
            <Sparkles className="h-3 w-3 text-emerald-300" />
          ) : (
            <Lock className="h-3 w-3 text-[#D6AD43]" />
          )}
          {revealed ? 'Unlocked' : `Locked · Opens ${dateLabel}`}
        </span>

        {!compact && !revealed && (
          <span className="text-[10.5px] text-[#8BA399]">{countdown}</span>
        )}
      </div>

      {showPrivacyNote && (
        <p className="flex items-center gap-1.5 text-[11px] text-[#8BA399]">
          <Users className="h-3 w-3 shrink-0 text-[#D6AD43]" />
          <span>Only members of this friends group can read this wish.</span>
        </p>
      )}
    </div>
  );
}
