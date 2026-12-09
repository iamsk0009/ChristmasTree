import { Calendar, Gift, Lock, PencilLine, Send, Sparkles, Users } from 'lucide-react';
import { DEFAULT_CHRISTMAS_REVEAL_AT, formatRevealDateLabel } from '../../utils/christmasReveal';

export default function WishPreview({
  message,
  senderName,
  isAnonymous,
  treeTitle,
  isSubmitting = false,
  isEditing = false,
  onEdit,
  onSend,
}) {
  const displaySender = isAnonymous ? 'Anonymous' : senderName.trim() || 'Friend';
  const openDateLabel = formatRevealDateLabel(DEFAULT_CHRISTMAS_REVEAL_AT);

  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D6AD43]">
          Preview Your Holiday Card
        </p>
        <p className="mt-1 text-xs text-[#B8CEC4]">
          For <span className="font-medium text-[#F7F3E9]">{treeTitle}</span>
        </p>
      </div>

      {/* Sealed Emerald Glass Christmas Keepsake Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[#D6AD43]/28 bg-gradient-to-br from-[#0D5B43]/38 via-[#052E25]/48 to-[#063A34]/42 p-5 text-[#F7F3E9] shadow-[0_18px_42px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.12)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D6AD43]/60 to-transparent"
        />

        {/* Card Header: Opening Date + Sealed Badge + Seal Icon */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#D6AD43]/18 pb-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#D8E7E0]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Calendar className="h-3.5 w-3.5 text-[#D6AD43]" />
              Opening date: {openDateLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/30 bg-[#D6AD43]/14 px-2.5 py-0.5 text-[10px] font-semibold text-[#F5D78E]">
              <Lock className="h-2.5 w-2.5 text-[#D6AD43]" />
              Sealed
            </span>
          </div>

          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/35 bg-[#D6AD43]/12 text-[#D6AD43] shadow-[0_0_16px_rgba(214,173,67,0.14)]"
          >
            <Gift className="h-4 w-4" />
          </span>
        </div>

        {/* Wish Message */}
        <div className="min-h-[96px] py-1">
          <p className="whitespace-pre-wrap break-words font-editorial text-base leading-relaxed text-[#F7F3E9] sm:text-[17px]">
            “{message}”
          </p>
        </div>

        {/* Card Footer: Sender & Keepsake Label */}
        <div className="mt-4 flex items-center justify-between border-t border-[#D6AD43]/18 pt-3">
          <span className="font-editorial text-sm font-semibold text-[#F5D78E]">
            — {displaySender}
          </span>
          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#B8CEC4]">
            <Sparkles className="h-3 w-3 text-[#D6AD43]" />
            Christmas Keepsake
          </span>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-center gap-2.5 rounded-xl border border-[#CBDCD3]/14 bg-white/[0.04] px-3.5 py-2.5 text-xs text-[#D8E7E0]">
        <Users className="h-4 w-4 shrink-0 text-[#D6AD43]" />
        <span>Only members of this friends group can read this wish.</span>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-between">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onEdit}
          className="ct-wishes-glass-control inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/45 disabled:opacity-50"
        >
          <PencilLine className="h-4 w-4 text-[#D6AD43]" />
          Edit Wish
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSend}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] px-5 py-2.5 text-xs font-semibold text-[#061812] shadow-[0_10px_28px_rgba(214,173,67,0.24)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {isSubmitting ? 'Sending...' : isEditing ? 'Save Wish' : 'Send Wish'}
        </button>
      </div>
    </div>
  );
}
