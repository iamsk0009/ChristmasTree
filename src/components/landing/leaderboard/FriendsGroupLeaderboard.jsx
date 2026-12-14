import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, Trophy } from 'lucide-react';
import villageBg from '../../../assets/backgrounds/christmas-village.webp';
import { DEFAULT_SHARED_TREES } from '../../../data/mockSharedTreesData';
import LeaderboardHeader from './LeaderboardHeader';
import LeaderboardRank from './LeaderboardRank';
import LeaderboardTreePreview from './LeaderboardTreePreview';
import ContributorStats from './ContributorStats';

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
  const [inspectedTarget, setInspectedTarget] = useState(null); // { group, rank }

  const featuredDemoGroup = useMemo(() => {
    const base =
      DEFAULT_SHARED_TREES.find((t) => t.id === 'shared-evergreen-circle') ||
      DEFAULT_SHARED_TREES[0];
    if (!base) return null;
    return {
      ...base,
      groupId: base.id,
      groupName: 'Evergreen Circle',
      uniqueContributorCount: 15,
      contributionCount: 15,
      lighting: {
        ...base.lighting,
        pointColor: base.lighting?.pointColor || base.lighting?.color || '#ffd280',
      },
    };
  }, []);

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
      className="relative flex flex-col items-center justify-center overflow-hidden border-t border-[#D6AD43]/15 bg-[#031214] py-12 sm:py-14"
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

      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8">
        <LeaderboardHeader />

        {featuredDemoGroup && (
          <div className="mx-auto mt-7 w-full max-w-[400px] sm:mt-8">
            <article className="lb-card flex flex-col items-center transition-transform duration-300 hover:-translate-y-1.5">
              <LeaderboardRank rank={1} />

              <div className="relative w-full overflow-hidden rounded-2xl border border-[#D6AD43]/80 bg-[#061C15]/88 shadow-[0_0_50px_rgba(214,173,67,0.25)] backdrop-blur-md">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(214,173,67,0.16),transparent_65%)]" />
                <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-[#D6AD43]/35 motion-safe:animate-pulse" />

                <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-full border border-[#D6AD43]/45 bg-[#041412]/85 px-2.5 py-0.5 text-[9.5px] font-semibold tracking-[0.14em] uppercase text-[#F5D78E] backdrop-blur-md">
                  DEMO PREVIEW
                </span>

                <LeaderboardTreePreview
                  groupConfig={featuredDemoGroup}
                  isWinner
                  onInspectTree={(group) => setInspectedTarget({ group, rank: 1 })}
                />

                <ContributorStats
                  groupName={featuredDemoGroup.groupName}
                  uniqueContributorCount={featuredDemoGroup.uniqueContributorCount}
                  contributionCount={featuredDemoGroup.contributionCount}
                  highestContributorCount={featuredDemoGroup.uniqueContributorCount}
                  rank={1}
                />
              </div>
            </article>
          </div>
        )}

        {/* View Full Leaderboard CTA */}
        <div className="mt-7 flex justify-center sm:mt-8">
          <Link
            to="/explore"
            className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-[#D6AD43]/45 bg-[#061812]/80 px-7 py-3 text-xs font-semibold tracking-wide text-[#D6AD43] backdrop-blur-md transition-all duration-200 hover:border-[#D6AD43] hover:bg-[#0B291F] hover:shadow-[0_0_24px_rgba(214,173,67,0.25)] sm:w-auto sm:text-sm"
          >
            <Trophy className="h-4 w-4" />
            <span>View Full Leaderboard</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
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
    </section>
  );
}
