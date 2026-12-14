import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, RefreshCw, Sparkles, TreePine } from 'lucide-react';
import villageBg from '../../../assets/backgrounds/christmas-village.webp';
import { DEFAULT_SHARED_TREES } from '../../../data/mockSharedTreesData';
import { getPublicLeaderboardTrees } from '../../../services/firebase/treeService';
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
  const [topThree, setTopThree] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [inspectedTarget, setInspectedTarget] = useState(null); // { group, rank }

  const demoGroup = useMemo(() => {
    const base = DEFAULT_SHARED_TREES[0];
    if (!base) return null;
    const decorations = Array.isArray(base.decorations) ? base.decorations : [];
    const uniqueContributors = new Set(
      decorations.map((d) => d?.contributorId).filter(Boolean)
    ).size;

    return {
      ...base,
      isDemo: true,
      visibility: 'public',
      lighting: {
        enabled: true,
        style: 'golden-glow',
        colors: ['#FFD36A', '#FFC44D', '#FFE28A'],
        color: '#FFD36A',
        pointColor: '#FFD36A',
        brightness: 1.08,
      },
      activeContributorCount: uniqueContributors || 6,
      uniqueContributorCount: uniqueContributors || 6,
      ornamentCount: decorations.length,
      contributionCount: decorations.length,
    };
  }, []);

  const fetchTopThree = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { trees } = await getPublicLeaderboardTrees({ limitCount: 3 });
      setTopThree(trees.slice(0, 3));
    } catch (err) {
      setLoadError(
        err?.message || 'Unable to load the public leaderboard right now.'
      );
      setTopThree([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTopThree();
  }, [fetchTopThree]);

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
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#031214] via-[#041815]/85 to-[#031214]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-12 mx-auto h-96 max-w-4xl rounded-full bg-[radial-gradient(circle,rgba(214,173,67,0.12),transparent_68%)] blur-2xl"
      />

      {/* Bokeh dots */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {BOKEH_DOTS.map((dot, idx) => (
          <span
            key={idx}
            style={{ left: dot.left, top: dot.top }}
            className={`absolute rounded-full blur-[1px] ${dot.size} ${dot.color}`}
          />
        ))}
      </div>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <LeaderboardHeader />

        {isLoading ? (
          <div
            aria-label="Loading leaderboard rankings"
            className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-[340px] animate-pulse rounded-3xl border border-[#D6AD43]/20 bg-[#071D17]/75"
              />
            ))}
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="mx-auto mt-8 max-w-lg rounded-3xl border border-[#D6AD43]/25 bg-[#071D17]/90 p-8 text-center backdrop-blur-xl"
          >
            <p className="font-editorial text-xl font-semibold text-[#F7F3E9]">
              Leaderboard Temporarily Unavailable
            </p>
            <p className="mt-1.5 text-xs text-[#8BA399]">{loadError}</p>
            <button
              type="button"
              onClick={fetchTopThree}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/50 bg-[#D6AD43]/15 px-5 py-2 text-xs font-semibold text-[#F5D78E] hover:bg-[#D6AD43] hover:text-[#061812]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try Again
            </button>
          </div>
        ) : topThree.length === 0 && demoGroup ? (
          <div className="mt-6">
            <div className="mb-4 flex justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#D6AD43]/45 bg-[#071D17]/90 px-4 py-1.5 text-[10.5px] font-semibold tracking-[0.18em] uppercase text-[#F5D78E] shadow-[0_6px_24px_rgba(0,0,0,0.4)] backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-[#D6AD43]" />
                Demo · Example — Not a Real Ranking
              </span>
            </div>
            <LeaderboardPodium
              topThree={[demoGroup]}
              onInspectTree={(group, rank) => setInspectedTarget({ group, rank })}
            />
            <div className="mx-auto mt-6 flex max-w-xl flex-col items-center justify-between gap-3 rounded-2xl border border-[#D6AD43]/25 bg-[#071D17]/80 px-5 py-3.5 text-center backdrop-blur-xl sm:flex-row sm:text-left">
              <p className="text-xs leading-relaxed text-[#A7BDB4]">
                No public friend groups have opted in yet. Start a Shared Tree and enable Public Leaderboard in My Trees to claim #1.
              </p>
              <Link
                to="/create"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#D6AD43] px-4 py-2 text-xs font-semibold text-[#061812] hover:brightness-105"
              >
                <TreePine className="h-3.5 w-3.5" />
                Start a Shared Tree
              </Link>
            </div>
          </div>
        ) : topThree.length === 0 ? (
          <div className="mx-auto mt-8 max-w-lg rounded-3xl border border-[#D6AD43]/25 bg-[#071D17]/85 p-8 text-center backdrop-blur-xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D6AD43]/35 bg-[#D6AD43]/12">
              <TreePine className="h-6 w-6 text-[#D6AD43]" />
            </div>
            <h3 className="mt-3 font-editorial text-2xl font-semibold text-[#F7F3E9]">
              Be the First Group on the Podium
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8BA399]">
              No public friend groups have opted in yet. Create a Shared Tree, invite friends to decorate, and join the Public Leaderboard from My Trees.
            </p>
            <Link
              to="/create"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#D6AD43] px-5 py-2.5 text-xs font-semibold text-[#061812] hover:brightness-105"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Start a Shared Tree
            </Link>
          </div>
        ) : (
          <LeaderboardPodium
            topThree={topThree}
            onInspectTree={(group, rank) => setInspectedTarget({ group, rank })}
          />
        )}

        <div className="mt-9 flex justify-center sm:mt-10">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 rounded-full border border-[#D6AD43]/50 bg-[#08221A]/90 px-6 py-2.5 text-xs font-semibold text-[#F5D78E] shadow-[0_12px_30px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all hover:border-[#D6AD43] hover:bg-[#D6AD43] hover:text-[#061812]"
          >
            <span>Explore Full Leaderboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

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
