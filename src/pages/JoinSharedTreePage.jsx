import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Gift,
  Globe,
  Lock,
  Sparkles,
  TreePine,
  Users,
  XCircle,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  acceptCloudInvitation,
  acceptInvitation,
  addGroupMember,
  declineCloudInvitation,
  declineInvitation,
  mergeCloudInvitations,
  selectPendingInvitations,
  selectSavedTrees,
  setActiveSharedTree,
  upsertCloudSharedTree,
} from '../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../features/auth/authSlice';
import { isFirebaseConfigured } from '../services/firebase/firebase';
import {
  getInvitationByToken,
  getSharedTreeInvitePreview,
} from '../services/firebase/invitationService';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';
import TopNav from '../components/ui/TopNav';
import villageBg from '../assets/backgrounds/christmas-village-2.webp';

const SharedTreeCardPreview = lazy(() =>
  import('../components/shared/SharedTreeCardPreview')
);

export default function JoinSharedTreePage() {
  const { shareId } = useParams();
  const [searchParams] = useSearchParams();
  const inviteEmail = searchParams.get('email') || '';
  const inviteToken = searchParams.get('token') || '';
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const trees = useAppSelector(selectSavedTrees);
  const pendingInvitations = useAppSelector(selectPendingInvitations);
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const useCloudShared = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreview
  );
  const currentUser = authUser || SIMULATED_CURRENT_USER;
  const [joinedNow, setJoinedNow] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [declinedNow, setDeclinedNow] = useState(false);
  const [isLoadingCloudTree, setIsLoadingCloudTree] = useState(false);
  const [joinError, setJoinError] = useState('');
  const navTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(navTimerRef.current), []);

  const tree = useMemo(
    () =>
      trees.find(
        (t) => t.shareId === shareId || t.id === shareId || t.sharedTreeId === shareId
      ) || null,
    [trees, shareId]
  );

  useEffect(() => {
    if (!useCloudShared || !shareId) return undefined;
    let active = true;
    if (!tree) setIsLoadingCloudTree(true);

    getSharedTreeInvitePreview({ shareId, token: inviteToken || null })
      .then((res) => {
        if (!active) return;
        if (res?.tree) dispatch(upsertCloudSharedTree(res.tree));
        if (res?.invitation) dispatch(mergeCloudInvitations([res.invitation]));
      })
      .catch(async () => {
        if (!active || !inviteToken) return;
        const cloudInvite = await getInvitationByToken(inviteToken).catch(() => null);
        if (active && cloudInvite) dispatch(mergeCloudInvitations([cloudInvite]));
      })
      .finally(() => {
        if (active) setIsLoadingCloudTree(false);
      });

    return () => {
      active = false;
    };
  }, [useCloudShared, shareId, inviteToken, tree?.id, dispatch]);

  const isAlreadyMember = useMemo(() => {
    if (!tree) return false;
    if (tree.isMember) return true;
    if (tree.ownerId === currentUser.id) return true;
    if (Array.isArray(tree.memberIds) && tree.memberIds.includes(currentUser.id)) return true;
    return (tree.members || []).some((m) => (m.id || m.uid) === currentUser.id);
  }, [tree, currentUser.id]);

  const matchingInviteRecord = useMemo(() => {
    if (!tree || !inviteEmail) return null;
    return (
      pendingInvitations.find(
        (inv) =>
          inv.sharedTreeId === tree.sharedTreeId &&
          inv.email.toLowerCase() === inviteEmail.trim().toLowerCase()
      ) || null
    );
  }, [tree, pendingInvitations, inviteEmail]);

  const matchingPendingInvite =
    matchingInviteRecord?.status === 'pending' ? matchingInviteRecord : null;

  const invitationStatus = useMemo(() => {
    if (!tree) return 'invalid';
    if (isAlreadyMember) return 'already_member';
    if (matchingInviteRecord) {
      if (matchingInviteRecord.status === 'declined') return 'declined';
      if (matchingInviteRecord.status === 'revoked') return 'not_authorized';
      if (
        matchingInviteRecord.expiresAt &&
        new Date(matchingInviteRecord.expiresAt).getTime() < Date.now()
      ) {
        return 'expired';
      }
      if (
        inviteEmail &&
        currentUser.email &&
        currentUser.email.toLowerCase() !== inviteEmail.trim().toLowerCase()
      ) {
        return 'not_authorized';
      }
      if (matchingInviteRecord.status === 'accepted') return 'accepted';
      return 'pending';
    }
    return 'open';
  }, [tree, isAlreadyMember, matchingInviteRecord, inviteEmail, currentUser.email]);

  const handleJoinTree = async () => {
    if (
      !tree ||
      isJoining ||
      isAlreadyMember ||
      invitationStatus === 'accepted' ||
      invitationStatus === 'declined' ||
      invitationStatus === 'expired' ||
      invitationStatus === 'not_authorized'
    ) {
      return;
    }
    setJoinError('');
    setIsJoining(true);

    if (useCloudShared) {
      try {
        await dispatch(
          acceptCloudInvitation({
            invitationId: matchingPendingInvite?.id || null,
            treeId: tree.id,
            shareId: tree.shareId || shareId,
            token: inviteToken || null,
            user: currentUser,
          })
        ).unwrap();
      } catch (err) {
        setJoinError(typeof err === 'string' ? err : err?.message || 'Could not join shared tree.');
        setIsJoining(false);
        return;
      }
    } else {
      dispatch(
        addGroupMember({
          sharedTreeId: tree.sharedTreeId,
          member: {
            id: currentUser.id,
            name: currentUser.name,
            role: 'member',
          },
        })
      );
      if (matchingPendingInvite || inviteEmail) {
        dispatch(
          acceptInvitation({
            sharedTreeId: tree.sharedTreeId,
            email: matchingPendingInvite?.email || inviteEmail,
            member: {
              id: currentUser.id,
              name: currentUser.name,
            },
          })
        );
      }
    }

    dispatch(setActiveSharedTree(tree.id));
    setJoinedNow(true);
    setIsJoining(false);
    clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      navigate(`/create?sharedTreeId=${encodeURIComponent(tree.id)}`);
    }, 450);
  };

  const handleDeclineInvite = async () => {
    if (!matchingPendingInvite) return;
    if (useCloudShared) {
      await dispatch(
        declineCloudInvitation({
          invitationId: matchingPendingInvite.id,
          user: currentUser,
        })
      );
    } else {
      dispatch(declineInvitation(matchingPendingInvite.id));
    }
    setDeclinedNow(true);
  };

  const handleOpenTree = () => {
    if (!tree) return;
    dispatch(setActiveSharedTree(tree.id));
    navigate(`/create?sharedTreeId=${encodeURIComponent(tree.id)}`);
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#041418] text-[#F7F3E9]">
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#041418]/70 via-[#041418]/85 to-[#041418]" />

      <TopNav />

      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-12">
        {isLoadingCloudTree && !tree ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D6AD43]/25 border-t-[#D6AD43]" />
            <span className="text-xs text-[#F5D78E]/80">Loading invitation...</span>
          </div>
        ) : !tree ? (
          <div className="w-full max-w-md rounded-3xl border border-rose-400/25 bg-[#071C16]/90 p-8 text-center shadow-2xl backdrop-blur-xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/30 bg-rose-500/15">
              <AlertTriangle className="h-6 w-6 text-rose-300" />
            </div>
            <h1 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
              Invalid or Expired Invite Link
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#8BA399]">
              We couldn&apos;t find a shared Christmas tree for invite code{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-[#F5D78E]">
                {shareId}
              </code>
              . Ask your friend for a fresh share link or explore public community trees.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/explore"
                className="rounded-full bg-[#D6AD43] px-5 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
              >
                Explore Public Trees
              </Link>
              <Link
                to="/my-trees"
                className="rounded-full border border-[#F7F3E9]/15 px-5 py-2 text-xs font-medium text-[#F7F3E9]/85 hover:border-[#D6AD43]/40"
              >
                My Shared Trees
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid w-full overflow-hidden rounded-3xl border border-[#D6AD43]/30 bg-[#061914]/92 shadow-[0_30px_90px_rgba(0,0,0,0.65)] backdrop-blur-2xl md:grid-cols-2">
            {/* Left: Live 3D Tree Preview */}
            <div className="relative h-72 border-b border-[#D6AD43]/15 bg-[#041214] md:h-auto md:min-h-[380px] md:border-b-0 md:border-r">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-xs text-[#8BA399]">
                    Loading 3D tree preview...
                  </div>
                }
              >
                <SharedTreeCardPreview
                  treeConfiguration={tree.treeConfiguration}
                  decorations={tree.decorations}
                  wishDecorations={tree.wishDecorations}
                  topper={tree.topper}
                  lighting={tree.lighting}
                />
              </Suspense>

              <span
                className={`absolute left-4 top-4 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium backdrop-blur-md ${
                  tree.visibility === 'public'
                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-400/35 bg-amber-500/15 text-amber-200'
                }`}
              >
                {tree.visibility === 'public' ? (
                  <Globe className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                {tree.visibility === 'public' ? 'Public Tree' : 'Private Invite'}
              </span>
            </div>

            {/* Right: Invitation Details & CTA */}
            <div className="flex flex-col justify-between p-6 sm:p-8">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6AD43]">
                  <Sparkles className="h-3.5 w-3.5" />
                  You&apos;re Invited to Decorate
                </span>

                <h1 className="mt-2 font-editorial text-3xl font-semibold text-[#F7F3E9]">
                  {tree.groupName}
                </h1>
                <p className="mt-1 text-xs text-[#8BA399]">
                  Hosted by <strong className="text-[#F7F3E9]">{tree.ownerName}</strong> ·{' '}
                  {tree.themeLabel}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#041412]/80 p-3">
                    <div className="flex items-center gap-1.5 text-[10.5px] text-[#8BA399]">
                      <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                      Friends Contributed
                    </div>
                    <p className="mt-1 font-editorial text-xl font-semibold text-[#F7F3E9]">
                      {tree.contributors.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#041412]/80 p-3">
                    <div className="flex items-center gap-1.5 text-[10.5px] text-[#8BA399]">
                      <Gift className="h-3.5 w-3.5 text-[#D6AD43]" />
                      Decorations Added
                    </div>
                    <p className="mt-1 font-editorial text-xl font-semibold text-[#F7F3E9]">
                      {tree.decorations.length}
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-[#D6AD43]/25 bg-[#D6AD43]/8 p-3.5 text-xs leading-relaxed text-[#F5D78E]">
                  <strong className="font-semibold">Group Rule:</strong> Decorate using
                  the tree&apos;s decoration limits, edit or remove items anytime, and press{' '}
                  <strong>Finish Decoration</strong> when you&apos;re done.
                </div>
              </div>

              <div className="mt-6 space-y-2.5">
                {joinError && (
                  <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {joinError}
                  </div>
                )}
                {joinedNow ? (
                  <div className="flex items-center justify-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 py-3 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Joined! Opening shared workspace...
                  </div>
                ) : declinedNow || invitationStatus === 'declined' ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#F7F3E9]/15 bg-white/5 p-3.5 text-xs text-[#8BA399]">
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
                    <span>This invitation was declined.</span>
                  </div>
                ) : invitationStatus === 'expired' ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>This invitation link has expired. Ask the owner for a new invite.</span>
                  </div>
                ) : invitationStatus === 'not_authorized' ? (
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                    <Lock className="h-4 w-4 shrink-0 text-rose-400" />
                    <span>You are not authorized for this invitation (revoked or email mismatch).</span>
                  </div>
                ) : isAlreadyMember || invitationStatus === 'accepted' ? (
                  <>
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Already a Member · You&apos;re part of this shared tree.</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenTree}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#D6AD43] py-3 text-xs font-semibold text-[#061812] shadow-lg transition-colors hover:bg-[#E7C66E]"
                    >
                      <TreePine className="h-4 w-4" />
                      Open Shared Tree
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isJoining}
                      onClick={handleJoinTree}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-[#D6AD43] py-3 text-xs font-semibold text-[#061812] shadow-lg transition-colors hover:bg-[#E7C66E] disabled:opacity-65"
                    >
                      <Users className="h-4 w-4" />
                      {isJoining ? 'Joining...' : `Join ${tree.groupName}`}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    {matchingPendingInvite && (
                      <button
                        type="button"
                        onClick={handleDeclineInvite}
                        className="flex w-full items-center justify-center gap-2 rounded-full border border-[#F7F3E9]/15 py-2.5 text-xs font-medium text-[#8BA399] transition-colors hover:border-rose-400/40 hover:text-rose-300"
                      >
                        Decline Invitation
                      </button>
                    )}
                  </>
                )}

                <Link
                  to="/my-trees"
                  className="block text-center text-[11px] text-[#8BA399] hover:text-[#F7F3E9]"
                >
                  Back to My Shared Trees
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
