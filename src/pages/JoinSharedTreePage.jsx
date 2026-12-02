import { lazy, Suspense, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  acceptInvitation,
  addGroupMember,
  selectPendingInvitations,
  selectSavedTrees,
  setActiveSharedTree,
} from '../features/savedTrees/savedTreesSlice';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';
import TopNav from '../components/ui/TopNav';
import villageBg from '../assets/backgrounds/christmas-village 2.png';

const SharedTreeCardPreview = lazy(() =>
  import('../components/shared/SharedTreeCardPreview')
);

export default function JoinSharedTreePage() {
  const { shareId } = useParams();
  const [searchParams] = useSearchParams();
  const inviteEmail = searchParams.get('email') || '';
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const trees = useAppSelector(selectSavedTrees);
  const pendingInvitations = useAppSelector(selectPendingInvitations);
  const [joinedNow, setJoinedNow] = useState(false);

  const tree = useMemo(
    () =>
      trees.find(
        (t) => t.shareId === shareId || t.id === shareId || t.sharedTreeId === shareId
      ) || null,
    [trees, shareId]
  );

  const isAlreadyMember = useMemo(() => {
    if (!tree) return false;
    if (tree.ownerId === SIMULATED_CURRENT_USER.id) return true;
    return (tree.members || []).some((m) => m.id === SIMULATED_CURRENT_USER.id);
  }, [tree]);

  const matchingPendingInvite = useMemo(() => {
    if (!tree) return null;
    if (inviteEmail) {
      return (
        pendingInvitations.find(
          (inv) =>
            inv.sharedTreeId === tree.sharedTreeId &&
            inv.email.toLowerCase() === inviteEmail.trim().toLowerCase() &&
            inv.status === 'pending'
        ) || null
      );
    }
    return null;
  }, [tree, pendingInvitations, inviteEmail]);

  const handleJoinTree = () => {
    if (!tree) return;
    dispatch(
      addGroupMember({
        sharedTreeId: tree.sharedTreeId,
        member: {
          id: SIMULATED_CURRENT_USER.id,
          name: SIMULATED_CURRENT_USER.name,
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
            id: SIMULATED_CURRENT_USER.id,
            name: SIMULATED_CURRENT_USER.name,
          },
        })
      );
    }
    dispatch(setActiveSharedTree(tree.id));
    setJoinedNow(true);
    setTimeout(() => {
      navigate(`/create?sharedTreeId=${encodeURIComponent(tree.id)}`);
    }, 450);
  };

  const handleOpenTree = () => {
    if (!tree) return;
    dispatch(setActiveSharedTree(tree.id));
    navigate(`/create?sharedTreeId=${encodeURIComponent(tree.id)}`);
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#041418] text-[#F7F3E9]">
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#041418]/70 via-[#041418]/85 to-[#041418]" />

      <TopNav />

      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-12">
        {!tree ? (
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
                  <strong className="font-semibold">Group Rule:</strong> One friend can
                  place <strong>1 special decoration</strong> on this shared tree.
                </div>
              </div>

              <div className="mt-6 space-y-2.5">
                {joinedNow ? (
                  <div className="flex items-center justify-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 py-3 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Joined! Opening shared workspace...
                  </div>
                ) : isAlreadyMember ? (
                  <>
                    <div className="flex items-center gap-2 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>You&apos;re already a member of this group.</span>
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
                  <button
                    type="button"
                    onClick={handleJoinTree}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#D6AD43] py-3 text-xs font-semibold text-[#061812] shadow-lg transition-colors hover:bg-[#E7C66E]"
                  >
                    <Users className="h-4 w-4" />
                    Join {tree.groupName}
                    <ArrowRight className="h-4 w-4" />
                  </button>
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
