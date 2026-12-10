import { Check, Lock, Save, Share2, Users } from 'lucide-react';
import ARLaunchButton from '../../../features/ar-studio/components/ARLaunchButton';

export default function FinishStep({
  sharedTree = null,
  hasCurrentUserUsedSlot = false,
  isFinishingDecoration = false,
  onFinishDecoration,
  isSavingPersonal = false,
  onSavePersonal,
  onOpenShare,
  memberCount = 1,
}) {
  if (sharedTree) {
    return (
      <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
        <div className="min-w-0 text-center sm:text-left">
          <p className="text-xs font-semibold text-[#F5D78E]">
            {sharedTree.groupName || 'Shared Christmas Tree'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#B8CCC3]">
            {hasCurrentUserUsedSlot
              ? 'Your decoration contribution is completed and locked for this group.'
              : 'Ready to lock your contribution or invite more friends to decorate?'}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/30 bg-[#041410]/80 px-3 py-1.5 text-[11px] text-[#F5D78E]">
            <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
            {memberCount} {memberCount === 1 ? 'Member' : 'Members'}
          </span>

          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/45 bg-[#0B291F] px-4 py-2 text-xs font-semibold text-[#F7F3E9] transition-colors hover:border-[#D6AD43]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#D6AD43]" />
            Share Link
          </button>

          <ARLaunchButton
            sharedTree={sharedTree}
            label="View in AR"
            className="py-2 text-xs"
          />

          {hasCurrentUserUsedSlot ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/40 bg-[#061812] px-4 py-2 text-xs font-medium text-[#F5D78E]">
              <Lock className="h-3.5 w-3.5 text-[#D6AD43]" />
              Completed · Locked
            </span>
          ) : (
            <button
              type="button"
              disabled={isFinishingDecoration}
              onClick={onFinishDecoration}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43] bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-5 py-2 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105 disabled:opacity-60"
            >
              <Check className="h-3.5 w-3.5" />
              {isFinishingDecoration ? 'Finishing...' : 'Finish Decoration'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <div className="min-w-0 text-center sm:text-left">
        <p className="text-xs font-semibold text-[#F5D78E]">
          Save or Share Your Christmas Tree
        </p>
        <p className="mt-0.5 text-[11px] text-[#B8CCC3]">
          Save to your Personal Cloud Trees or turn this tree into a Shared Tree to decorate with friends.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          disabled={isSavingPersonal}
          onClick={onSavePersonal}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/50 bg-[#0B291F] px-4 py-2 text-xs font-semibold text-[#F5D78E] transition-colors hover:border-[#D6AD43] disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5 text-[#D6AD43]" />
          {isSavingPersonal ? 'Saving...' : 'Save Personal Tree'}
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-5 py-2 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
        >
          <Share2 className="h-3.5 w-3.5" />
          Share / Create Group
        </button>

        <ARLaunchButton
          sharedTree={null}
          label="View in AR"
          className="py-2 text-xs"
        />
      </div>
    </div>
  );
}
