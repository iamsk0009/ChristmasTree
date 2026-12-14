import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Heart, Lock, Sparkles, TreePine } from 'lucide-react';
import { useAppSelector } from '../app/hooks';
import { selectCurrentUser } from '../features/auth/authSlice';
import { selectSavedTrees } from '../features/savedTrees/savedTreesSlice';
import { selectAllWishes } from '../features/wishes/wishesSlice';
import { canViewTreeWishes } from '../utils/wishHelpers';
import {
  formatRevealCountdown,
  formatRevealDateLabel,
  isWishRevealed,
} from '../utils/christmasReveal';
import TopNav from '../components/ui/TopNav';
import LandingFooter from '../components/landing/LandingFooter';
import villageBg from '../assets/backgrounds/christmas-village-2.webp';

export default function MemoriesPage() {
  const user = useAppSelector(selectCurrentUser);
  const trees = useAppSelector(selectSavedTrees);
  const allWishes = useAppSelector(selectAllWishes);

  const memberTrees = useMemo(() => {
    if (!user?.id) return [];
    return trees.filter((t) => canViewTreeWishes(t, user.id));
  }, [trees, user?.id]);

  const memoriesByTree = useMemo(() => {
    const now = new Date();
    return memberTrees.map((tree) => {
      const treeId = tree.sharedTreeId || tree.id;
      const wishes = allWishes
        .filter((w) => w.treeId === treeId)
        .map((w) => {
          const revealed = isWishRevealed(w, now);
          return {
            ...w,
            isRevealed: revealed,
            displayMessage: revealed ? w.message : null,
            countdown: formatRevealCountdown(w.revealAt, now),
            revealLabel: formatRevealDateLabel(w.revealAt),
          };
        });
      return { tree, wishes };
    });
  }, [memberTrees, allWishes]);

  return (
    <div className="relative flex min-h-dvh flex-col bg-[#041418] text-[#F7F3E9]">
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        decoding="async"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#041418]/70 via-[#041418]/88 to-[#041418]" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D6AD43]/20 pb-6">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[#D6AD43]">
              Friends-Only Keepsakes
            </p>
            <h1 className="mt-1.5 font-editorial text-3xl font-semibold text-[#F7F3E9] sm:text-4xl">
              Holiday Memories &amp; Wishes
            </h1>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#8BA399]">
              Text wishes shared across your groups remain sealed until December 25
              and are visible only to accepted tree members.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/30 bg-[#061812] px-3.5 py-1.5 text-xs text-[#F5D78E]">
            <Calendar className="h-3.5 w-3.5 text-[#D6AD43]" />
            Reveals Dec 25
          </span>
        </div>

        {memoriesByTree.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#D6AD43]/25 bg-[#061812]/85 p-10 text-center">
            <Heart className="mx-auto mb-3 h-7 w-7 text-[#D6AD43]" />
            <h2 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
              No group memories yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs text-[#8BA399]">
              Create or join a shared Christmas tree to exchange sealed holiday
              wishes with friends and family.
            </p>
            <Link
              to="/my-trees"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#D6AD43] px-5 py-2.5 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
            >
              <TreePine className="h-4 w-4" />
              Go to My Trees
            </Link>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {memoriesByTree.map(({ tree, wishes }) => (
              <section
                key={tree.id}
                className="rounded-3xl border border-[#D6AD43]/25 bg-[#061812]/85 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F7F3E9]/10 pb-4">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
                      {tree.groupName}
                    </h2>
                    <p className="text-[11px] text-[#8BA399]">
                      {wishes.length} {wishes.length === 1 ? 'wish' : 'wishes'} · Member-only access
                    </p>
                  </div>
                  <Link
                    to={`/tree/${tree.shareId || tree.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/35 bg-[#D6AD43]/10 px-3.5 py-1.5 text-xs font-medium text-[#F5D78E] hover:bg-[#D6AD43]/20"
                  >
                    Open Tree Wishes
                  </Link>
                </div>

                {wishes.length === 0 ? (
                  <p className="pt-4 text-xs text-[#8BA399]">
                    No wishes added to this tree yet.
                  </p>
                ) : (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {wishes.map((w) => (
                      <article
                        key={w.id}
                        className="rounded-2xl border border-[#F7F3E9]/10 bg-[#051816]/80 p-4"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#D6AD43]">
                            {w.isAnonymous ? 'Anonymous Friend' : w.senderName}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#8BA399]">
                            {w.isRevealed ? (
                              <>
                                <Sparkles className="h-3 w-3 text-emerald-400" />
                                Revealed
                              </>
                            ) : (
                              <>
                                <Lock className="h-3 w-3 text-[#D6AD43]" />
                                {w.countdown}
                              </>
                            )}
                          </span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#F7F3E9]/85">
                          {w.isRevealed
                            ? w.displayMessage
                            : `Sealed until ${w.revealLabel}.`}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </main>

      <LandingFooter />
    </div>
  );
}
