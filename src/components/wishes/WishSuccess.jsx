import { Link } from 'react-router-dom';
import { ArrowLeft, Lock, Sparkles, TreePine } from 'lucide-react';
import { formatRevealDateLabel } from '../../utils/christmasReveal';
import OrnamentVisual from './OrnamentVisual';

export default function WishSuccess({
  treeTitle,
  wishCount,
  ornamentId,
  onBackToTree,
  onWriteAnother,
}) {
  const openDate = formatRevealDateLabel().replace('December', 'Dec');

  return (
    <div className="flex flex-col items-center py-5 text-center">
      {/* Prominent Selected Ornament */}
      <div className="mb-4 flex h-24 w-24 items-center justify-center rounded-3xl border border-[#D6AD43]/40 bg-gradient-to-b from-[#0C2C23] to-[#051816] shadow-[0_12px_32px_rgba(214,173,67,0.2)]">
        <OrnamentVisual ornamentId={ornamentId || 'classic-bauble'} size={76} />
      </div>

      <h3 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
        Your wish is on the tree.
      </h3>

      <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#8BA399]">
        Your ornament is now part of this Christmas tree.
        {treeTitle ? ` (${treeTitle})` : ''}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/35 bg-[#D6AD43]/12 px-3 py-1 text-[11px] font-medium text-[#F5D78E]">
          <Lock className="h-3 w-3 text-[#D6AD43]" />
          Opens {openDate}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F7F3E9]/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-[#F7F3E9]/85">
          <Sparkles className="h-3 w-3 text-[#D6AD43]" />
          {wishCount} {wishCount === 1 ? 'Wish' : 'Wishes'} on Tree
        </span>
      </div>

      <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
        <Link
          to="/select-tree"
          onClick={onBackToTree}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] px-5 py-2.5 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
        >
          <TreePine className="h-4 w-4" />
          Create my tree
        </Link>

        <button
          type="button"
          onClick={onBackToTree}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#F7F3E9]/20 bg-white/5 px-4 py-2 text-xs font-medium text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/45 hover:text-[#F5D78E]"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#D6AD43]" />
          Back to Christmas tree
        </button>

        {onWriteAnother && (
          <button
            type="button"
            onClick={onWriteAnother}
            className="mt-1 text-[11px] font-medium text-[#8BA399] underline-offset-4 hover:text-[#D6AD43] hover:underline"
          >
            Write another wish
          </button>
        )}
      </div>
    </div>
  );
}
