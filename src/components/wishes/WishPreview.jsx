import { Calendar, Lock, PencilLine, Send, Users } from 'lucide-react';
import { DEFAULT_CHRISTMAS_REVEAL_AT, formatRevealDateLabel } from '../../utils/christmasReveal';
import { ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import OrnamentVisual from './OrnamentVisual';

export default function WishPreview({
  message,
  senderName,
  isAnonymous,
  ornamentId,
  treeTitle,
  isSubmitting = false,
  isEditing = false,
  onEdit,
  onSend,
}) {
  const displaySender = isAnonymous ? 'Anonymous' : senderName.trim() || 'Friend';
  const openDateLabel = formatRevealDateLabel(DEFAULT_CHRISTMAS_REVEAL_AT);
  const ornament = ORNAMENT_ITEMS.find((item) => item.id === ornamentId) || null;

  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D6AD43]">
          Preview Your Holiday Card
        </p>
        <p className="mt-1 text-xs text-[#8BA399]">
          For <span className="font-medium text-[#F7F3E9]">{treeTitle}</span>
        </p>
      </div>

      {/* Christmas Paper Card Preview (outer wrapper reserves room so sticker is never clipped) */}
      <div className={ornament ? 'pr-3 pt-3 sm:pr-4 sm:pt-4' : ''}>
        <div className="relative rounded-2xl border border-[#D6AD43]/45 bg-[#FBF6EC] p-5 text-[#1A2421] shadow-[0_18px_40px_rgba(0,0,0,0.35)] sm:p-6">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1.5 rounded-t-2xl bg-gradient-to-r from-[#8B1E24] via-[#D6AD43] to-[#14532D]"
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

          <div
            className={`mb-3 flex flex-wrap items-center gap-2 border-b border-[#1A2421]/10 pb-2.5 text-[11px] text-[#5B5347] ${
              ornament ? 'pr-10 sm:pr-12' : ''
            }`}
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Calendar className="h-3.5 w-3.5 text-[#8B1E24]" />
              Opening date: {openDateLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#8B1E24]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#8B1E24]">
              <Lock className="h-2.5 w-2.5" />
              Sealed
            </span>
          </div>

          <div
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(180, 155, 108, 0.2) 31px, rgba(180, 155, 108, 0.2) 32px)',
              backgroundPosition: '0 4px',
            }}
            className={`min-h-[96px] py-1 ${ornament ? 'pr-9 sm:pr-11' : ''}`}
          >
            <p className="whitespace-pre-wrap break-words font-editorial text-base leading-[32px] text-[#1A2421] sm:text-lg">
              “{message}”
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#1A2421]/10 pt-3">
            <span className="font-editorial text-sm font-semibold text-[#14532D]">
              — {displaySender}
            </span>
            <span className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#7C7466]">
              Christmas Letter
            </span>
          </div>
        </div>
      </div>

      {/* Selected Tree Ornament Summary */}
      {ornament && (
        <div className="flex items-center justify-between rounded-xl border border-[#D6AD43]/30 bg-[#051816]/90 px-3.5 py-2.5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D6AD43]/25 bg-[#04120F]">
              <OrnamentVisual ornamentId={ornament.id} size={38} />
            </div>
            <div>
              <span className="block text-xs font-semibold text-[#F7F3E9]">
                {ornament.name}
              </span>
              <span className="text-[10.5px] text-[#8BA399]">
                Tree ornament attached to your wish
              </span>
            </div>
          </div>
          <span
            className="h-4 w-4 rounded-full border border-white/30"
            style={{ backgroundColor: ornament.defaultColor }}
            title={ornament.defaultColor}
          />
        </div>
      )}

      {/* Privacy Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#D6AD43]/25 bg-[#051816]/80 px-3.5 py-2.5 text-xs text-[#F7F3E9]/85">
        <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#D6AD43]" />
        <span>Only members of this friends group can read this wish.</span>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onEdit}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F7F3E9]/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/50 hover:bg-white/10 disabled:opacity-50"
        >
          <PencilLine className="h-4 w-4 text-[#D6AD43]" />
          Edit Wish
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSend}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] px-5 py-2.5 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {isSubmitting ? 'Sending...' : isEditing ? 'Save Wish' : 'Send Wish'}
        </button>
      </div>
    </div>
  );
}
