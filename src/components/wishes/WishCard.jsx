import { Lock, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import { formatRevealDateLabel } from '../../utils/christmasReveal';
import { canManageWish } from '../../utils/wishHelpers';
import OrnamentVisual from './OrnamentVisual';
import WishRevealStatus from './WishRevealStatus';

export default function WishCard({
  wish,
  currentUserId,
  onOpen,
  onEdit,
  onDelete,
}) {
  const canManage = canManageWish(wish, currentUserId);
  const openDate = formatRevealDateLabel(wish.revealAt);
  const ornament = wish.ornamentId
    ? ORNAMENT_ITEMS.find((item) => item.id === wish.ornamentId) || null
    : null;

  return (
    <article
      onClick={() => onOpen?.(wish)}
      className={`rounded-2xl border border-[#D6AD43]/22 bg-[#051816]/85 p-3.5 shadow-lg transition-colors hover:border-[#D6AD43]/45 ${
        onOpen ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-xs font-semibold text-[#F7F3E9]">
              {wish.publicSenderName}
            </span>
            {canManage && (
              <span className="rounded-full border border-[#D6AD43]/35 bg-[#D6AD43]/12 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#F5D78E]">
                You
              </span>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <WishRevealStatus
              status={wish.status}
              revealAt={wish.revealAt}
              compact
            />
            {ornament && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F7F3E9]/12 bg-[#071C16] px-2 py-0.5 text-[10px] font-medium text-[#F7F3E9]/85">
                <OrnamentVisual ornamentId={ornament.id} size={16} />
                <span>{ornament.name}</span>
              </span>
            )}
          </div>
        </div>

        {canManage && (
          <div className="flex shrink-0 items-center gap-1">
            {onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(wish);
                }}
                aria-label="Edit your wish"
                title="Edit your wish"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] transition-colors hover:bg-white/10 hover:text-[#D6AD43]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(wish.id);
                }}
                aria-label="Delete your wish"
                title="Delete your wish"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Body: Hidden before Dec 25, revealed on/after Dec 25 */}
      {wish.isRevealed && wish.message ? (
        <div className="mt-3 rounded-xl border border-[#D6AD43]/25 bg-[#FBF6EC] p-3 text-xs leading-relaxed text-[#1A2421]">
          <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#14532D]">
            <Sparkles className="h-3 w-3 text-[#D6AD43]" />
            Christmas Message
          </div>
          <p className="whitespace-pre-wrap break-words">{wish.message}</p>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#F7F3E9]/10 bg-[#071C16]/75 px-3 py-2.5 text-[11px] text-[#8BA399]">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
          <span>
            Sealed holiday message — opens on{' '}
            <strong className="text-[#F7F3E9]/85">{openDate}</strong> for group
            members.
          </span>
        </div>
      )}
    </article>
  );
}
