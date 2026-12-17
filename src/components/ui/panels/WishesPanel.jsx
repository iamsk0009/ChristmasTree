import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  X,
  ChevronRight,
  ExternalLink,
  Gift,
  Heart,
  Loader2,
  Lock,
  Share2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectSavedTrees } from '../../../features/savedTrees/savedTreesSlice';
import {
  deleteCloudWish,
  deleteWish,
  makeSelectAuthorizedTreeWishes,
  selectWishCloudErrorForTree,
  setCloudTreeWishes,
  setCloudTreeWishesError,
} from '../../../features/wishes/wishesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../../services/firebase/firebase';
import {
  getPersonalWishTreeId,
  isPersonalWishTreeId,
  subscribeToTreeWishes,
} from '../../../services/firebase/wishService';
import { useWishRevealClock } from '../../../hooks/useWishRevealClock';
import { ORNAMENT_ITEMS } from '../../../data/decorationCatalog';
import { SIMULATED_CURRENT_USER } from '../../../data/mockSharedTreesData';
import { formatRevealDateLabel } from '../../../utils/christmasReveal';
import { canManageWish, canViewTreeWishes } from '../../../utils/wishHelpers';
import OrnamentVisual from '../../wishes/OrnamentVisual';
import WishDetailModal from '../../wishes/WishDetailModal';
import WishEditor from '../../wishes/WishEditor';
import WishRevealStatus from '../../wishes/WishRevealStatus';
import FestiveToast from '../FestiveToast';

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
  presentation = 'full',
}) {
  const dispatch = useAppDispatch();
  const revealNow = useWishRevealClock();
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

  const ownedSharedTrees = useMemo(
    () =>
      savedTrees.filter(
        (t) =>
          t.ownerId === currentUser.id &&
          (t.isShared === true || Boolean(t.sharedTreeId))
      ),
    [savedTrees, currentUser.id]
  );

  const personalTreeId = getPersonalWishTreeId(currentUser.id);
  const personalWishesTarget = useMemo(
    () =>
      personalTreeId
        ? {
            id: personalTreeId,
            ownerId: currentUser.id,
            groupName: 'Personal Wishes',
            isPersonalWishes: true,
            visibility: 'private',
          }
        : null,
    [personalTreeId, currentUser.id]
  );

  const availableTargets = useMemo(() => {
    const list = [];
    if (personalWishesTarget) list.push(personalWishesTarget);
    ownedSharedTrees.forEach((t) => list.push(t));
    return list;
  }, [personalWishesTarget, ownedSharedTrees]);

  const [selectedOwnedTreeId, setSelectedOwnedTreeId] = useState(null);
  const [expandedWish, setExpandedWish] = useState(null);
  const [isWishesModalOpen, setIsWishesModalOpen] = useState(false);
  const [isWishEditorOpen, setIsWishEditorOpen] = useState(false);
  const [authToast, setAuthToast] = useState(null);
  const [wishFilter, setWishFilter] = useState('all');

  useEffect(() => {
    if (!isWishesModalOpen) return undefined;
    const handleKeyDown = (event) => {
      // Let WishDetailModal handle Escape when a wish detail dialog is open on top
      if (event.key === 'Escape' && !expandedWish) {
        setIsWishesModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isWishesModalOpen, expandedWish]);

  const targetTree = useMemo(() => {
    if (sharedTree) return sharedTree;
    if (availableTargets.length === 0) return null;
    if (selectedOwnedTreeId) {
      const match = availableTargets.find((t) => t.id === selectedOwnedTreeId);
      if (match) return match;
    }
    return availableTargets[0];
  }, [sharedTree, availableTargets, selectedOwnedTreeId]);

  const isMember = useMemo(
    () => canViewTreeWishes(targetTree, currentUser.id),
    [targetTree, currentUser.id]
  );
  const isPersonalWishesTree = Boolean(
    targetTree &&
      (targetTree.isPersonalWishes || isPersonalWishTreeId(targetTree.id))
  );
  const isSharedWishesTree = Boolean(
    targetTree && (targetTree.isShared === true || targetTree.sharedTreeId)
  );
  const isLoggedOutVisitor =
    !isAuthenticated || !authUser?.id || Boolean(authUser?.isPreviewSession);
  const canWriteWish = Boolean(
    (isSharedWishesTree || isPersonalWishesTree) &&
      isMember &&
      (useCloudWishes || (isAuthenticated && authUser?.isPreviewSession))
  );

  const handleWriteWishClick = () => {
    if (canWriteWish) {
      setIsWishEditorOpen(true);
      return;
    }
    if (isLoggedOutVisitor) {
      setAuthToast({
        id: Date.now(),
        title: 'Sign In Required',
        message: 'Sign in with your verified account to write a Christmas wish.',
        variant: 'warning',
      });
    }
  };
  const wishWriteUnavailableMessage = !targetTree
    ? 'Sign in to write a wish.'
    : !isSharedWishesTree && !isPersonalWishesTree
      ? 'Wishes can only be written for your personal wishes or a shared tree.'
      : !isMember
        ? 'Only accepted members of this tree can write a wish.'
        : !isAuthenticated
          ? authUser?.id
            ? 'Verify your email address before writing a wish.'
            : 'Sign in with your verified account to write a wish.'
          : 'Wish writing is unavailable right now.';

  const targetTreeId = targetTree ? (targetTree.sharedTreeId || targetTree.id) : null;

  const handleDeleteExpandedWish = async (wish) => {
    if (!wish || !canManageWish(wish, currentUser.id)) return;
    const wishTreeId = wish.treeId || targetTreeId;
    if (useCloudWishes && wishTreeId) {
      try {
        await dispatch(
          deleteCloudWish({ treeId: wishTreeId, wishId: wish.id })
        ).unwrap();
        setExpandedWish(null);
      } catch {
        // Error surfaced in wish slice / modal remains open
      }
      return;
    }
    dispatch(deleteWish({ id: wish.id, actorId: currentUser.id }));
    setExpandedWish(null);
  };

  useEffect(() => {
    if (!useCloudWishes || !targetTreeId || !isMember) return undefined;
    const unsub = subscribeToTreeWishes(
      targetTreeId,
      (cloudWishes) => {
        dispatch(setCloudTreeWishes({ treeId: targetTreeId, wishes: cloudWishes }));
      },
      (err) => {
        dispatch(
          setCloudTreeWishesError({
            treeId: targetTreeId,
            message: err?.message || 'Could not sync wishes.',
          })
        );
      },
      { uid: currentUser.id }
    );
    return () => unsub();
  }, [useCloudWishes, targetTreeId, isMember, currentUser.id, dispatch]);

  const wishError = useAppSelector((state) =>
    selectWishCloudErrorForTree(state, targetTreeId)
  );
  const hasCloudSnapshot = useAppSelector((state) =>
    Boolean(targetTreeId && Array.isArray(state.wishes?.cloudByTreeId?.[targetTreeId]))
  );
  const reduxCloudLoading = useAppSelector((state) =>
    Boolean(targetTreeId && state.wishes?.cloudLoadingByTreeId?.[targetTreeId])
  );
  const isLoadingWishes = Boolean(
    useCloudWishes &&
      targetTreeId &&
      isMember &&
      !wishError &&
      (reduxCloudLoading || !hasCloudSnapshot)
  );

  const selectAuthorizedWishes = useMemo(makeSelectAuthorizedTreeWishes, []);
  const wishes = useAppSelector((state) =>
    selectAuthorizedWishes(state, targetTree, currentUser.id, revealNow)
  );

  const uniqueFriendCount = useMemo(
    () => new Set(wishes.map((w) => w.senderId)).size,
    [wishes]
  );
  const lockedWishCount = wishes.filter((wish) => wish.status === 'locked').length;
  const revealedWishCount = wishes.filter((wish) => wish.status === 'revealed').length;
  const filteredWishes = wishFilter === 'all'
    ? wishes
    : wishes.filter((wish) => wish.status === wishFilter);
  const wishesContent = (
    <ReceivedWishesContent
      targetTree={targetTree}
      isMember={isMember}
      wishes={wishes}
      isLoading={isLoadingWishes}
      errorMessage={wishError}
      onSelectWish={setExpandedWish}
    />
  );

  if (presentation === 'creator') {
    return (
      <div className="relative flex flex-col gap-1.5 px-1 pt-1 pb-0 sm:px-2">
        <div className="flex min-w-0 flex-col items-center gap-1.5 sm:flex-row sm:justify-between sm:gap-4">
          <div className="flex min-w-0 items-center gap-3 self-start sm:self-center">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/35 bg-white/[0.06] text-[#E7C35B] shadow-[0_0_22px_rgba(214,173,67,0.12)] backdrop-blur-xl">
              <Gift className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-editorial text-lg font-semibold leading-tight text-[#F7F3E9] sm:text-xl">Holiday Wishes</h3>
              <p className="mt-1 text-[11px] text-[#AFC2B9] sm:text-xs">
                {isPersonalWishesTree
                  ? 'Keep your personal Christmas wishes private to you.'
                  : 'Share your warm wishes with your friends.'}
              </p>
            </div>
          </div>
          <div className="grid w-full shrink-0 grid-cols-2 gap-2 sm:w-[250px]">
            <DashboardStat label="Wishes" value={isMember ? wishes.length : 0} />
            <DashboardStat label="Friends" value={isMember ? uniqueFriendCount : 0} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-[#D6AD43]/20 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <label htmlFor="creator-wishes-tree-select" className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]">
              {sharedTree ? 'Your Shared Tree' : 'Wishes Space'}
            </label>
            {!sharedTree && availableTargets.length > 1 && targetTree ? (
              <select
                id="creator-wishes-tree-select"
                value={targetTree.id}
                onChange={(e) => setSelectedOwnedTreeId(e.target.value)}
                className="min-w-0 rounded-lg border border-[#D6AD43]/25 bg-[#051816]/90 px-3 py-1.5 text-base text-[#F7F3E9] outline-none focus:border-[#D6AD43] sm:w-64 sm:text-xs"
              >
                {availableTargets.map((t) => <option key={t.id} value={t.id}>{t.groupName}</option>)}
              </select>
            ) : (
              <span className="truncate text-xs text-[#E7EDE9]">{targetTree?.groupName || 'Personal Wishes'}</span>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleWriteWishClick}
              disabled={!canWriteWish && !isLoggedOutVisitor}
              title={!canWriteWish ? wishWriteUnavailableMessage : undefined}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#D6AD43]/55 bg-gradient-to-r from-[#D6AD43]/20 to-[#4BB39A]/15 px-3 py-2 text-[11px] font-semibold text-[#F5D78E] shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_16px_rgba(214,173,67,0.1)] backdrop-blur-xl transition hover:border-[#E7C35B]/75 hover:bg-[#D6AD43]/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />Write a Wish
            </button>
            <button
              type="button"
              onClick={() => setIsWishesModalOpen(true)}
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E7C35B] to-[#C9A64B] px-3 py-2 text-[11px] font-semibold text-[#061812] shadow-[0_5px_18px_rgba(214,173,67,0.2)] transition hover:brightness-110"
            >
              <Heart className="h-3.5 w-3.5" />View All Wishes
            </button>
          </div>
        </div>

        {!canWriteWish && (
          <p className="text-right text-[10px] leading-snug text-[#AFC2B9]" role="status">
            {wishWriteUnavailableMessage}
          </p>
        )}

        {isWishesModalOpen && createPortal(
          <div
            className={`fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 ${
              expandedWish ? 'bg-[#020B09]/10' : 'bg-[#020B09]/18'
            }`}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !expandedWish) {
                setIsWishesModalOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="creator-wishes-modal-title"
              className="wish-popup-enter relative flex max-h-[min(84dvh,760px)] w-full max-w-3xl flex-col overflow-hidden rounded-[28px] border border-[#E5C158]/50 bg-gradient-to-br from-[#0F634C]/28 via-[#073D31]/24 to-[#042820]/34 text-[#F7F3E9] shadow-[0_28px_72px_rgba(0,0,0,0.48),0_0_32px_rgba(214,173,67,0.14),inset_0_1px_0_rgba(255,250,235,0.34),inset_0_-1px_0_rgba(229,193,88,0.18)] backdrop-blur-2xl"
            >
              {/* Top champagne-gold glass reflection & subtle corner sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#F7DF94]/90 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_6%,rgba(255,255,255,0.12),transparent_40%),radial-gradient(circle_at_88%_92%,rgba(214,173,67,0.1),transparent_44%)]"
              />

              <div className="relative flex shrink-0 items-center justify-between border-b border-[#E5C158]/22 px-4 py-3 sm:px-6">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5C158]/40 bg-[#08382C]/35 text-[#F5D78E] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-md">
                      <Gift className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <h2 id="creator-wishes-modal-title" className="font-editorial text-lg font-semibold leading-tight text-[#F7F3E9]">All Wishes</h2>
                      <p className="truncate text-[10.5px] text-[#C8D9D1]">{targetTree?.groupName || 'Your shared tree'}</p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsWishesModalOpen(false)}
                  aria-label="Close wishes"
                  className="ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E5C158]/30 bg-[#062920]/45 text-[#E5EFEA] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-md transition hover:border-[#E5C158]/65 hover:text-[#F5D78E]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="relative flex shrink-0 gap-1.5 border-b border-white/[0.08] px-3 py-2 sm:gap-2 sm:px-5">
                {[
                  { id: 'all', label: 'All Wishes', count: wishes.length },
                  { id: 'locked', label: 'Locked', count: lockedWishCount },
                  { id: 'revealed', label: 'Revealed', count: revealedWishCount },
                ].map((filter) => {
                  const active = wishFilter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setWishFilter(filter.id)}
                      aria-pressed={active}
                      className={`inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[10.5px] font-semibold backdrop-blur-md transition sm:gap-2 sm:px-3 sm:text-[11px] ${
                        active
                          ? 'border-[#E5C158]/55 bg-[#0D5944]/45 text-[#F5D78E] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_18px_rgba(214,173,67,0.12)]'
                          : 'border-[#E5C158]/20 bg-[#07362A]/30 text-[#C2D4CC] hover:border-[#E5C158]/40 hover:bg-white/[0.06] hover:text-[#F7F3E9]'
                      }`}
                    >
                      <span className="truncate">{filter.label}</span>
                      <span className={`rounded-full px-1.5 py-0.5 text-[9px] tabular-nums ${active ? 'bg-[#D6AD43]/22 text-[#F5D78E]' : 'bg-white/[0.08] text-[#C8D9D1]'}`}>{filter.count}</span>
                    </button>
                  );
                })}
              </div>
              <div className="ct-scroll relative min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
                <ReceivedWishesContent
                  targetTree={targetTree}
                  isMember={isMember}
                  wishes={filteredWishes}
                  isLoading={isLoadingWishes}
                  errorMessage={wishError}
                  onSelectWish={setExpandedWish}
                  creatorCards
                  emptyMessage={wishFilter === 'locked' ? 'No locked wishes right now.' : wishFilter === 'revealed' ? 'No revealed wishes yet.' : 'Your Christmas tree is waiting for wishes. Share it with your friends!'}
                />
              </div>
            </section>
          </div>,
          document.body
        )}
        <WishDetailModal
          wish={expandedWish}
          presentation="creator"
          onBack={() => setExpandedWish(null)}
          onClose={() => {
            setExpandedWish(null);
            setIsWishesModalOpen(false);
          }}
          onDelete={
            expandedWish && canManageWish(expandedWish, currentUser.id)
              ? handleDeleteExpandedWish
              : null
          }
        />
        <WishEditor
          isOpen={isWishEditorOpen && canWriteWish}
          sharedTree={targetTree}
          currentUser={currentUser}
          wishCount={wishes.length}
          onClose={() => setIsWishEditorOpen(false)}
          closeOnSuccess
        />
        {authToast &&
          createPortal(
            <FestiveToast
              toast={authToast}
              onDismiss={() => setAuthToast(null)}
              className="z-[90]"
            />,
            document.body
          )}
      </div>
    );
  }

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
              ? `${targetTree.groupName} · ${isPersonalWishesTree ? 'Private to you' : 'Friends-only wishes'}`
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

      {/* Owned Tree Selector when owner has multiple wish spaces */}
      {!sharedTree && availableTargets.length > 1 && targetTree && (
        <div className="mb-3">
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
            Wishes Space
          </label>
          <select
            value={targetTree.id}
            onChange={(e) => setSelectedOwnedTreeId(e.target.value)}
            className="w-full rounded-xl border border-[#F7F3E9]/15 bg-[#051816] px-3 py-1.5 text-base text-[#F7F3E9] focus:border-[#D6AD43] focus:outline-none sm:text-xs"
          >
            {availableTargets.map((t) => (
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

      {wishesContent}

      {/* Wish Detail Modal (Locked countdown before Dec 25 / Full message on Dec 25) */}
      <WishDetailModal
        wish={expandedWish}
        onClose={() => setExpandedWish(null)}
        onDelete={
          expandedWish && canManageWish(expandedWish, currentUser.id)
            ? handleDeleteExpandedWish
            : null
        }
      />
    </div>
  );
}

function DashboardStat({ label, value }) {
  return (
    <div className="rounded-xl border border-[#D6AD43]/22 bg-[#041711]/65 px-3 py-2 backdrop-blur-xl">
      <div className="text-[9px] font-semibold uppercase tracking-[0.15em] text-[#9EB5AC]">{label}</div>
      <div className="mt-0.5 font-editorial text-xl font-semibold leading-none text-[#F5D78E]">{value}</div>
    </div>
  );
}

function ReceivedWishesContent({
  targetTree,
  isMember,
  wishes,
  isLoading = false,
  errorMessage = null,
  onSelectWish,
  creatorCards = false,
  emptyMessage = 'Your Christmas tree is waiting for wishes. Share it with your friends!',
}) {
  if (targetTree && !isMember) {
    return (
      <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5 text-[11px] leading-relaxed text-amber-100/90 backdrop-blur-md">
        <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#F5D78E]">
          <Lock className="h-3.5 w-3.5 text-[#D6AD43]" />Friends Group Only
        </div>
        Only accepted members of this friends group can view its wishes.
      </div>
    );
  }
  if (errorMessage) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center rounded-2xl border border-amber-400/35 bg-[#2A180D]/40 p-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md"
      >
        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15">
          <Lock className="h-4 w-4 text-amber-300" />
        </div>
        <p className="text-xs font-semibold text-[#F5D78E]">Unable to load wishes</p>
        <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-amber-100/85">
          {errorMessage}
        </p>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div
        role="status"
        className="flex flex-col items-center rounded-2xl border border-[#E5C158]/28 bg-[#07362A]/32 p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-md"
      >
        <Loader2 className="mb-2.5 h-5 w-5 animate-spin text-[#F5D78E]" />
        <p className="text-xs font-medium text-[#E5EFEA]">Loading wishes...</p>
      </div>
    );
  }
  if (!targetTree || wishes.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-[#E5C158]/28 bg-[#07362A]/32 p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-md">
        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5C158]/35 bg-[#08382C]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
          <Sparkles className="h-4 w-4 text-[#F5D78E]" />
        </div>
        <p className="text-xs leading-relaxed text-[#E5EFEA]/90">{emptyMessage}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      {wishes.map((wish) => {
        const openDate = formatRevealDateLabel(wish.revealAt);
        const createdDate = formatCreatedDate(wish.createdAt);
        const ornament = wish.ornamentId ? ORNAMENT_ITEMS.find((item) => item.id === wish.ornamentId) || null : null;
        if (creatorCards) {
          const sender = wish.publicSenderName || 'Friend';
          const senderInitials = sender
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0])
            .join('')
            .toUpperCase();
          return (
            <button
              key={wish.id}
              type="button"
              onClick={() => onSelectWish(wish)}
              aria-label={`Open wish from ${sender}, ${wish.isRevealed ? 'revealed' : 'locked'}${createdDate ? `, ${createdDate}` : ''}`}
              className="group flex w-full items-start gap-3 rounded-2xl border border-[#E5C158]/28 bg-[#07362A]/34 p-3 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_22px_rgba(0,0,0,0.16)] backdrop-blur-md transition duration-200 hover:border-[#E5C158]/55 hover:bg-[#0B4A3A]/42 sm:items-center sm:px-4"
            >
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5C158]/35 bg-[#08382C]/45 font-editorial text-xs font-semibold text-[#F5D78E] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
                {senderInitials || 'F'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[#F7F3E9]">{sender}</span>
                  {createdDate && <span className="inline-flex shrink-0 items-center gap-1 text-[9px] text-[#B8CBC2]"><CalendarDays className="h-3 w-3" />{createdDate}</span>}
                </span>
                <span className="mt-1.5 flex min-w-0 items-center justify-between gap-2">
                  <span className="min-w-0"><WishRevealStatus status={wish.status} revealAt={wish.revealAt} compact /></span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#B8CBC2] transition group-hover:translate-x-0.5 group-hover:text-[#F5D78E]" />
                </span>
                {wish.isRevealed && wish.message ? (
                  <span className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-[#D8E6DF]">{wish.message}</span>
                ) : (
                  <span className="mt-2 flex items-center gap-1.5 text-[10px] text-[#C8D9D1]"><Lock className="h-3 w-3 shrink-0 text-[#F5D78E]" />Opens {openDate}</span>
                )}
              </span>
            </button>
          );
        }
        return (
          <div key={wish.id} onClick={() => onSelectWish(wish)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectWish(wish); } }} className="cursor-pointer rounded-xl border border-[#D6AD43]/22 bg-[#051816]/85 p-3 transition-colors hover:border-[#D6AD43]/45">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-[#F7F3E9]">{wish.publicSenderName}</span>
              {createdDate && <span className="shrink-0 text-[10px] text-[#8BA399]">{createdDate}</span>}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <WishRevealStatus status={wish.status} revealAt={wish.revealAt} compact />
              {ornament && <span className="inline-flex items-center gap-1 rounded-full border border-[#F7F3E9]/12 bg-[#071C16] px-2 py-0.5 text-[10px] text-[#F7F3E9]/85"><OrnamentVisual ornamentId={ornament.id} size={15} /><span>{ornament.name}</span></span>}
            </div>
            {wish.isRevealed && wish.message ? (
              <p className="mt-2.5 line-clamp-2 rounded-lg border border-[#D6AD43]/20 bg-[#FBF6EC] px-2.5 py-2 text-[11px] leading-relaxed text-[#1A2421]">{wish.message}</p>
            ) : (
              <div className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-[#F7F3E9]/8 bg-[#071C16]/75 px-2.5 py-2 text-[10.5px] text-[#8BA399]"><Lock className="h-3 w-3 shrink-0 text-[#D6AD43]" /><span>Sealed {'\u00B7'} Opens {openDate}</span></div>
            )}
          </div>
        );
      })}
    </div>
  );
}
