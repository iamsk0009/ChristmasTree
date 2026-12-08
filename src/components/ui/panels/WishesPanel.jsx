import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  ExternalLink,
  Heart,
  Lock,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectSavedTrees } from '../../../features/savedTrees/savedTreesSlice';
import {
  makeSelectAuthorizedTreeWishes,
  setCloudTreeWishes,
  setCloudTreeWishesError,
} from '../../../features/wishes/wishesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../../services/firebase/firebase';
import { subscribeToTreeWishes } from '../../../services/firebase/wishService';
import { ORNAMENT_ITEMS } from '../../../data/decorationCatalog';
import { SIMULATED_CURRENT_USER } from '../../../data/mockSharedTreesData';
import { formatRevealDateLabel } from '../../../utils/christmasReveal';
import { canViewTreeWishes } from '../../../utils/wishHelpers';
import OrnamentVisual from '../../wishes/OrnamentVisual';
import WishDetailModal from '../../wishes/WishDetailModal';
import WishRevealStatus from '../../wishes/WishRevealStatus';

function formatCreatedDate(iso) {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export default function WishesPanel({
  onCollapse,
  sharedTree = null,
  onOpenShare = null,
}) {
  const dispatch = useAppDispatch();
  const savedTrees = useAppSelector(selectSavedTrees);
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = authUser || SIMULATED_CURRENT_USER;
  const useCloudWishes = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      authUser?.id &&
      !authUser?.isPreviewSession
  );

  const ownedTrees = useMemo(
    () => savedTrees.filter((t) => t.ownerId === currentUser.id),
    [savedTrees, currentUser.id]
  );

  const [selectedOwnedTreeId, setSelectedOwnedTreeId] = useState(null);
  const [expandedWish, setExpandedWish] = useState(null);

  const targetTree = useMemo(() => {
    if (sharedTree) return sharedTree;
    if (ownedTrees.length === 0) return null;
    if (selectedOwnedTreeId) {
      const match = ownedTrees.find((t) => t.id === selectedOwnedTreeId);
      if (match) return match;
    }
    return ownedTrees[0];
  }, [sharedTree, ownedTrees, selectedOwnedTreeId]);

  const isMember = useMemo(
    () => canViewTreeWishes(targetTree, currentUser.id),
    [targetTree, currentUser.id]
  );

  useEffect(() => {
    if (!useCloudWishes || !targetTree?.id || !isMember) return undefined;
    const treeId = targetTree.id;
    const unsub = subscribeToTreeWishes(
      treeId,
      (cloudWishes) => {
        dispatch(setCloudTreeWishes({ treeId, wishes: cloudWishes }));
      },
      (err) => {
        dispatch(
          setCloudTreeWishesError({
            treeId,
            message: err?.message || 'Could not sync wishes.',
          })
        );
      },
      { uid: currentUser.id }
    );
    return () => unsub();
  }, [useCloudWishes, targetTree?.id, isMember, currentUser.id, dispatch]);

  const selectAuthorizedWishes = useMemo(makeSelectAuthorizedTreeWishes, []);
  const wishes = useAppSelector((state) =>
    selectAuthorizedWishes(state, targetTree, currentUser.id)
  );

  const uniqueFriendCount = useMemo(
    () => new Set(wishes.map((w) => w.senderId)).size,
    [wishes]
  );

  return (
    <div className="p-4 sm:p-5">
      {/* Header */}
      <div className="mb-4 flex items-start justify-between gap-2 border-b border-[#F7F3E9]/8 pb-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold leading-tight text-[#F7F3E9]">
            Holiday Wishes
          </h2>
          <p className="mt-0.5 text-[10.5px] text-[#8BA399]">
            {targetTree
              ? `${targetTree.groupName} · Friends-only wishes`
              : 'Receive sealed Christmas wishes from friends.'}
          </p>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse panel"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Owned Tree Selector when owner has multiple shared trees */}
      {!sharedTree && ownedTrees.length > 1 && targetTree && (
        <div className="mb-3">
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
            Your Shared Tree
          </label>
          <select
            value={targetTree.id}
            onChange={(e) => setSelectedOwnedTreeId(e.target.value)}
            className="w-full rounded-xl border border-[#F7F3E9]/15 bg-[#051816] px-3 py-1.5 text-base text-[#F7F3E9] focus:border-[#D6AD43] focus:outline-none sm:text-xs"
          >
            {ownedTrees.map((t) => (
              <option key={t.id} value={t.id}>
                {t.groupName}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Stats Summary */}
      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-[#D6AD43]/25 bg-[#051816]/85 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8BA399]">
            <Heart className="h-3 w-3 text-[#D6AD43]" />
            <span>Wishes</span>
          </div>
          <p className="mt-1 font-editorial text-xl font-semibold text-[#F7F3E9]">
            {isMember ? wishes.length : 0}
          </p>
        </div>

        <div className="rounded-xl border border-[#D6AD43]/25 bg-[#051816]/85 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8BA399]">
            <Users className="h-3 w-3 text-[#D6AD43]" />
            <span>Friends</span>
          </div>
          <p className="mt-1 font-editorial text-xl font-semibold text-[#F7F3E9]">
            {isMember ? uniqueFriendCount : 0}
          </p>
        </div>
      </div>

      {/* Share My Tree & Visitor Page Actions */}
      <div className="mb-4 flex flex-col gap-2">
        {onOpenShare && (
          <button
            type="button"
            onClick={onOpenShare}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] px-3.5 py-2 text-xs font-semibold text-[#061812] shadow-md transition-all hover:brightness-105"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share My Tree
          </button>
        )}

        {targetTree && (
          <Link
            to={`/tree/${targetTree.shareId || targetTree.id}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#F7F3E9]/15 bg-[#051816]/80 px-3 py-1.5 text-[11px] font-medium text-[#F5D78E] transition-colors hover:border-[#D6AD43]/45 hover:bg-white/5"
          >
            <ExternalLink className="h-3 w-3" />
            Open Shared Tree Page
          </Link>
        )}
      </div>

      {/* Received Wishes List */}
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
          My Received Wishes
        </span>
        <span className="text-[10px] text-[#8BA399]">Opens Dec 25</span>
      </div>

      {targetTree && !isMember ? (
        <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-[11px] leading-relaxed text-amber-100/90">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#F5D78E]">
            <Lock className="h-3.5 w-3.5 text-[#D6AD43]" />
            Friends Group Only
          </div>
          Only accepted members of this friends group can view its wishes.
        </div>
      ) : wishes.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-[#D6AD43]/20 bg-[#051816]/80 p-5 text-center">
          <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-[#D6AD43]/30 bg-[#0B291F]">
            <Sparkles className="h-4 w-4 text-[#D6AD43]" />
          </div>
          <p className="text-xs leading-relaxed text-[#F7F3E9]/80">
            Your Christmas tree is waiting for wishes. Share it with your
            friends!
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {wishes.map((wish) => {
            const openDate = formatRevealDateLabel(wish.revealAt);
            const createdDate = formatCreatedDate(wish.createdAt);
            const ornament = wish.ornamentId
              ? ORNAMENT_ITEMS.find((item) => item.id === wish.ornamentId) || null
              : null;
            return (
              <div
                key={wish.id}
                onClick={() => setExpandedWish(wish)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setExpandedWish(wish);
                  }
                }}
                className="cursor-pointer rounded-xl border border-[#D6AD43]/22 bg-[#051816]/85 p-3 transition-colors hover:border-[#D6AD43]/45"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[#F7F3E9]">
                    {wish.publicSenderName}
                  </span>
                  {createdDate && (
                    <span className="shrink-0 text-[10px] text-[#8BA399]">
                      {createdDate}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <WishRevealStatus
                    status={wish.status}
                    revealAt={wish.revealAt}
                    compact
                  />
                  {ornament && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#F7F3E9]/12 bg-[#071C16] px-2 py-0.5 text-[10px] text-[#F7F3E9]/85">
                      <OrnamentVisual ornamentId={ornament.id} size={15} />
                      <span>{ornament.name}</span>
                    </span>
                  )}
                </div>

                {wish.isRevealed && wish.message ? (
                  <p className="mt-2.5 line-clamp-2 rounded-lg border border-[#D6AD43]/20 bg-[#FBF6EC] px-2.5 py-2 text-[11px] leading-relaxed text-[#1A2421]">
                    {wish.message}
                  </p>
                ) : (
                  <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-[#F7F3E9]/8 bg-[#071C16]/75 px-2.5 py-2 text-[10.5px] text-[#8BA399]">
                    <Lock className="h-3 w-3 shrink-0 text-[#D6AD43]" />
                    <span>Sealed · Opens {openDate}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Wish Detail Modal (Locked countdown before Dec 25 / Full message on Dec 25) */}
      <WishDetailModal
        wish={expandedWish}
        onClose={() => setExpandedWish(null)}
      />
    </div>
  );
}
