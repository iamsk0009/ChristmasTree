import { Clock, Crown, Mail, Sparkles, UserMinus, Users } from 'lucide-react';
import { useAppSelector } from '../../app/hooks';
import { selectCurrentUser } from '../../features/auth/authSlice';
import { SIMULATED_CURRENT_USER } from '../../data/mockSharedTreesData';

export default function SharedGroupMembers({
  sharedTree,
  pendingInvitations = [],
  onRevokeInvitation,
  onRemoveMember,
  compact = false,
}) {
  const authUser = useAppSelector(selectCurrentUser);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;

  if (!sharedTree) return null;

  const members = Array.isArray(sharedTree.members) ? sharedTree.members : [];
  const decorations = Array.isArray(sharedTree.decorations)
    ? sharedTree.decorations
    : [];
  const usedIds = new Set(
    Array.isArray(sharedTree.usedContributionUserIds)
      ? sharedTree.usedContributionUserIds
      : sharedTree.contributors || []
  );
  const decoratedUserIds = new Set(decorations.map((d) => d.contributorId));

  const treeInvites = pendingInvitations.filter(
    (inv) =>
      (inv.sharedTreeId === sharedTree.sharedTreeId || inv.treeId === sharedTree.id) &&
      inv.status === 'pending'
  );

  const isOwner = sharedTree.ownerId === currentUserId;

  return (
    <div className="space-y-3">
      {/* Accepted Members */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
            <Users className="h-3.5 w-3.5" />
            Group Members ({members.length})
          </span>
          <span className="text-[10px] text-[#8BA399]">
            {decorations.length} decorated
          </span>
        </div>

        <div
          className={`ct-scroll space-y-1.5 overflow-y-auto pr-1 ${
            compact ? 'max-h-36' : 'max-h-56'
          }`}
        >
          {members.map((member) => {
            const memberDec = decorations.find((d) => d.contributorId === member.id) || null;
            const memberContrib = (Array.isArray(sharedTree.contributions)
              ? sharedTree.contributions
              : []
            ).find((c) => c.participantId === member.id) || null;
            const hasDecorated = decoratedUserIds.has(member.id);
            const hasUsedSlot = usedIds.has(member.id) || Boolean(memberContrib);
            const isYou = member.id === currentUserId;
            const isMemberOwner =
              member.role === 'owner' || member.id === sharedTree.ownerId;
            const contribDateRaw =
              memberDec?.createdAt || memberContrib?.createdAt || member.contributedAt || null;
            const contribDateLabel = contribDateRaw
              ? new Date(contribDateRaw).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })
              : null;
            const previewColor =
              memberDec?.color || member.ornamentPreview?.color || '#D6AD43';
            const previewName =
              memberDec?.name || member.ornamentPreview?.name || null;

            return (
              <div
                key={member.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#F7F3E9]/8 bg-[#051816]/75 px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {member.photoURL ? (
                    <img
                      src={member.photoURL}
                      alt={member.name || 'Member'}
                      className="h-6 w-6 shrink-0 rounded-full border border-[#D6AD43]/30 object-cover"
                    />
                  ) : (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/30 bg-[#0B291F] text-[10px] font-semibold text-[#F5D78E]">
                      {(member.name || 'F').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 truncate font-medium text-[#F7F3E9]">
                      <span className="truncate">{member.name}</span>
                      {isYou && (
                        <span className="text-[9.5px] text-[#D6AD43]">(You)</span>
                      )}
                      {isMemberOwner && (
                        <Crown
                          className="h-3 w-3 shrink-0 text-[#D6AD43]"
                          title="Group Owner"
                        />
                      )}
                    </div>
                    {(previewName || contribDateLabel) && (
                      <div className="mt-0.5 flex items-center gap-1.5 truncate text-[9.5px] text-[#8BA399]">
                        {hasDecorated && previewName && (
                          <span className="inline-flex items-center gap-1 truncate">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full border border-white/25"
                              style={{ backgroundColor: previewColor }}
                            />
                            <span className="truncate">{previewName}</span>
                          </span>
                        )}
                        {contribDateLabel && <span>· {contribDateLabel}</span>}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {hasDecorated ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2 py-0.5 text-[9.5px] font-medium text-emerald-300">
                      <Sparkles className="h-2.5 w-2.5" />
                      Decoration added
                    </span>
                  ) : hasUsedSlot ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-medium text-amber-200">
                      Slot used (removed)
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#F7F3E9]/12 bg-white/5 px-2 py-0.5 text-[9.5px] text-[#8BA399]">
                      <Clock className="h-2.5 w-2.5" />
                      Waiting to decorate
                    </span>
                  )}
                  {isOwner && !isMemberOwner && onRemoveMember && (
                    <button
                      type="button"
                      onClick={() => onRemoveMember(member)}
                      title={`Remove ${member.name}`}
                      className="rounded-full p-1 text-rose-400/80 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <UserMinus className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pending Invitations (separated, never counted as contributors) */}
      <div className="border-t border-[#F7F3E9]/8 pt-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8BA399]">
            <Mail className="h-3 w-3 text-[#D6AD43]" />
            Pending Invitations ({treeInvites.length})
          </span>
        </div>

        {treeInvites.length === 0 ? (
          <p className="text-[10.5px] text-[#8BA399]/75">
            No pending email invitations.
          </p>
        ) : (
          <div className="space-y-1">
            {treeInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#F7F3E9]/8 bg-[#041214]/70 px-2.5 py-1 text-[10.5px]"
              >
                <span className="truncate text-[#F7F3E9]/80">{inv.email}</span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="rounded-full bg-[#D6AD43]/15 px-2 py-0.5 text-[9px] font-medium text-[#F5D78E]">
                    Pending
                  </span>
                  {isOwner && onRevokeInvitation && (
                    <button
                      type="button"
                      onClick={() => onRevokeInvitation(inv.id)}
                      className="text-[9.5px] text-rose-400 hover:text-rose-300"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
