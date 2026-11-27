import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Trophy, Users, X } from 'lucide-react';
import villageBg from '../../../assets/backgrounds/christmas-village.png';
import { useAppSelector } from '../../../app/hooks';
import { selectPublicSharedTrees } from '../../../features/savedTrees/savedTreesSlice';
import LeaderboardHeader from './LeaderboardHeader';
import LeaderboardPodium from './LeaderboardPodium';

const LeaderboardTreeModal = lazy(() => import('./LeaderboardTreeModal'));

gsap.registerPlugin(ScrollTrigger);

const BOKEH_DOTS = [
  { left: '8%', top: '22%', size: 'h-2 w-2', color: 'bg-[#D6AD43]/40' },
  { left: '16%', top: '65%', size: 'h-1.5 w-1.5', color: 'bg-[#FDE68A]/35' },
  { left: '84%', top: '20%', size: 'h-2.5 w-2.5', color: 'bg-[#D6AD43]/35' },
  { left: '91%', top: '58%', size: 'h-1.5 w-1.5', color: 'bg-[#FDE68A]/40' },
  { left: '28%', top: '14%', size: 'h-1 w-1', color: 'bg-white/35' },
  { left: '72%', top: '16%', size: 'h-1.5 w-1.5', color: 'bg-white/30' },
];

export default function FriendsGroupLeaderboard() {
  const sectionRef = useRef(null);
  const publicTrees = useAppSelector(selectPublicSharedTrees);
  const [modalOpen, setModalOpen] = useState(false);
  const [inspectedTarget, setInspectedTarget] = useState(null); // { group, rank }

  const sortedGroups = useMemo(() => {
    return [...publicTrees]
      .map((tree) => ({
        ...tree,
        groupId: tree.id,
        uniqueContributorCount: tree.contributors?.length || 0,
        contributionCount: tree.decorations?.length || 0,
        lighting: {
          ...tree.lighting,
          pointColor: tree.lighting?.pointColor || tree.lighting?.color || '#ffd280',
        },
      }))
      .sort((a, b) => {
        if (b.uniqueContributorCount !== a.uniqueContributorCount) {
          return b.uniqueContributorCount - a.uniqueContributorCount;
        }
        if ((b.updatedTs || 0) !== (a.updatedTs || 0)) {
          return (b.updatedTs || 0) - (a.updatedTs || 0);
        }
        return (a.groupName || '').localeCompare(b.groupName || '');
      });
  }, [publicTrees]);
  const topThree = useMemo(() => sortedGroups.slice(0, 3), [sortedGroups]);
  const highestCount = topThree[0]?.uniqueContributorCount || 1;

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReducedMotion || !sectionRef.current) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.lb-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.75,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 84%',
          once: true,
        },
      });

      gsap.from('.lb-card', {
        y: 26,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 78%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="leaderboard"
      aria-label="Friends Group Leaderboard"
      className="relative overflow-hidden border-t border-[#D6AD43]/15 bg-[#031214] py-20 sm:py-24"
    >
      {/* Dimmed snowy village atmosphere backdrop */}
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-bottom opacity-25"
        draggable={false}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#061812] via-[#031214]/72 to-[#061812]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(2,10,12,0.8)_100%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(214,173,67,0.10),transparent_60%)]" />

      {/* Lightweight ambient warm bokeh & snowfall flecks */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {BOKEH_DOTS.map((dot, idx) => (
          <span
            key={idx}
            className={`absolute rounded-full blur-[1px] ${dot.size} ${dot.color}`}
            style={{ left: dot.left, top: dot.top }}
          />
        ))}
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-8">
        <LeaderboardHeader />

        <LeaderboardPodium
          topThree={topThree}
          onInspectTree={(group, rank) => setInspectedTarget({ group, rank })}
        />

        {/* View Full Leaderboard CTA */}
        <div className="mt-12 flex justify-center">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-[#D6AD43]/45 bg-[#061812]/80 px-7 py-3 text-xs font-semibold tracking-wide text-[#D6AD43] backdrop-blur-md transition-all duration-200 hover:border-[#D6AD43] hover:bg-[#0B291F] hover:shadow-[0_0_24px_rgba(214,173,67,0.25)] sm:w-auto sm:text-sm"
          >
            <Trophy className="h-4 w-4" />
            <span>View Full Leaderboard</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </div>

      {/* Larger Interactive 3D Tree Modal */}
      {inspectedTarget && (
        <Suspense fallback={null}>
          <LeaderboardTreeModal
            group={inspectedTarget.group}
            rank={inspectedTarget.rank}
            onClose={() => setInspectedTarget(null)}
          />
        </Suspense>
      )}

      {/* Preview Modal for Full Leaderboard */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="full-leaderboard-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#D6AD43]/40 bg-[#061812] p-6 text-[#F7F3E9] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#F7F3E9]/10 pb-4">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#D6AD43]">
                  Friends &amp; Community
                </p>
                <h3
                  id="full-leaderboard-modal-title"
                  className="mt-1 font-editorial text-2xl font-semibold"
                >
                  Top Decorating Groups
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close leaderboard preview"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/15 text-[#8BA399] hover:text-[#F7F3E9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {sortedGroups.map((g, index) => {
                const ratio = Math.round(
                  (g.uniqueContributorCount / highestCount) * 100
                );
                return (
                  <div
                    key={g.groupId}
                    className="rounded-xl border border-[#F7F3E9]/10 bg-[#071C16]/80 px-4 py-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-bold text-[#D6AD43]">
                          #{index + 1}
                        </span>
                        <span className="font-semibold text-[#F7F3E9]">
                          {g.groupName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#8BA399]">
                        <span className="flex items-center gap-1 text-[#F7F3E9]/85">
                          <Users className="h-3 w-3 text-[#D6AD43]" />
                          {g.uniqueContributorCount} Friends Contributed
                        </span>
                        <span>{g.contributionCount} Decorations Added</span>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#031214]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#E6C35C] to-[#D6AD43]"
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-4 text-center text-[11px] text-[#8BA399]">
              Full interactive leaderboard &amp; group invitations coming in a
              future phase.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
