import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Compass,
  Eye,
  Gift,
  Globe,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import TopNav from '../components/ui/TopNav';
import LandingFooter from '../components/landing/LandingFooter';
import LeaderboardTreePreview from '../components/landing/leaderboard/LeaderboardTreePreview';
import {
  getPublicLeaderboardTrees,
  rankLeaderboardTrees,
} from '../services/firebase/treeService';
import villageBg from '../assets/backgrounds/christmas-village-2.webp';

const LeaderboardTreeModal = lazy(() =>
  import('../components/landing/leaderboard/LeaderboardTreeModal')
);

const PAGE_SIZE = 12;

export default function ExplorePage() {
  const [publicTrees, setPublicTrees] = useState([]);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('contributors'); // 'contributors' | 'recent' | 'decorations'
  const [inspectedTarget, setInspectedTarget] = useState(null);

  const loadInitialTrees = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await getPublicLeaderboardTrees({ limitCount: PAGE_SIZE });
      setPublicTrees(res.trees);
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err) {
      setLoadError(
        err?.message || 'Unable to load public leaderboard trees right now.'
      );
      setPublicTrees([]);
      setLastDoc(null);
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialTrees();
  }, [loadInitialTrees]);

  const handleLoadMore = async () => {
    if (!hasMore || !lastDoc || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const res = await getPublicLeaderboardTrees({
        limitCount: PAGE_SIZE,
        startAfterDoc: lastDoc,
      });
      setPublicTrees((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        const merged = [...prev, ...res.trees.filter((t) => !seen.has(t.id))];
        return rankLeaderboardTrees(merged);
      });
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err) {
      setLoadError(
        err?.message || 'Could not load additional public trees.'
      );
    } finally {
      setIsLoadingMore(false);
    }
  };

  const filteredTrees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = publicTrees.filter((t) => {
      if (!q) return true;
      return (
        String(t.groupName || '').toLowerCase().includes(q) ||
        String(t.themeLabel || '').toLowerCase().includes(q) ||
        String(t.ownerName || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'recent') {
      return [...list].sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
    }
    if (sortBy === 'decorations') {
      return [...list].sort((a, b) => {
        const ornDiff = (b.ornamentCount || 0) - (a.ornamentCount || 0);
        if (ornDiff !== 0) return ornDiff;
        return (b.activeContributorCount || 0) - (a.activeContributorCount || 0);
      });
    }
    return rankLeaderboardTrees(list);
  }, [publicTrees, searchQuery, sortBy]);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#041418] text-[#F7F3E9]">
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-15"
      />
      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-24 sm:px-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D6AD43]/30 bg-[#071D17]/80 px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#D6AD43]">
            <Compass className="h-3.5 w-3.5" />
            Public Community Leaderboard
          </div>
          <h1 className="mt-3 font-editorial text-4xl font-semibold tracking-tight sm:text-5xl">
            Explore Public Trees
          </h1>
          <p className="mt-2 text-sm text-[#8BA399]">
            Discover public Christmas trees opted in by friend groups. Rotate any tree in 3D and see its live decorations.
          </p>
        </div>

        {/* Search + Sort */}
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8BA399]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search public groups, themes, or hosts..."
              className="w-full rounded-full border border-[#F7F3E9]/12 bg-[#071C16]/90 py-2 pl-9 pr-4 text-base text-[#F7F3E9] placeholder-[#8BA399]/70 outline-none focus:border-[#D6AD43]/50 sm:text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#D6AD43]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort public trees"
              className="rounded-full border border-[#F7F3E9]/12 bg-[#071C16]/90 px-4 py-2 text-base text-[#F7F3E9] outline-none focus:border-[#D6AD43]/50 sm:text-xs"
            >
              <option value="contributors">Most Active Contributors</option>
              <option value="decorations">Most Decorations</option>
              <option value="recent">Recently Updated</option>
            </select>
          </div>
        </div>

        {/* Grid / States */}
        {isLoading ? (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="h-[380px] animate-pulse rounded-3xl border border-[#D6AD43]/20 bg-[#061914]/75"
              />
            ))}
          </div>
        ) : loadError && publicTrees.length === 0 ? (
          <div
            role="alert"
            className="mt-12 rounded-3xl border border-[#D6AD43]/20 bg-[#061914]/85 p-12 text-center"
          >
            <p className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
              Could not load public trees
            </p>
            <p className="mt-1 text-xs text-[#8BA399]">{loadError}</p>
            <button
              type="button"
              onClick={loadInitialTrees}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#D6AD43] px-5 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : filteredTrees.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-[#D6AD43]/20 bg-[#061914]/80 p-12 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-[#D6AD43]" />
            <h2 className="mt-3 font-editorial text-2xl font-semibold text-[#F7F3E9]">
              {searchQuery.trim()
                ? 'No public trees match your search'
                : 'No groups on the leaderboard yet'}
            </h2>
            <p className="mt-1 text-xs text-[#8BA399]">
              {searchQuery.trim()
                ? 'Try clearing your search or publish and opt in one of your shared trees from My Trees.'
                : 'Create a Shared Tree, set it to Public, and opt in to the leaderboard from My Trees.'}
            </p>
            <Link
              to="/my-trees"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#D6AD43] px-5 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
            >
              Go to My Trees
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredTrees.map((tree, idx) => (
                <article
                  key={tree.id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#D6AD43]/25 bg-[#061914]/90 shadow-[0_20px_50px_rgba(0,0,0,0.4)] transition-all hover:-translate-y-0.5 hover:border-[#D6AD43]/50"
                >
                  <div className="relative h-60 border-b border-[#D6AD43]/15 bg-[#041214]">
                    <LeaderboardTreePreview
                      groupConfig={tree}
                      heightClassName="h-60"
                      onInspectTree={() =>
                        setInspectedTarget({ group: tree, rank: idx + 1 })
                      }
                    />

                    <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300 backdrop-blur-md">
                      <Globe className="h-3 w-3" />
                      Public
                    </span>

                    {sortBy === 'contributors' && !searchQuery.trim() && (
                      <span className="absolute right-3.5 top-3.5 inline-flex items-center rounded-full border border-[#D6AD43]/45 bg-[#041411]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#F5D78E] backdrop-blur-md">
                        #{idx + 1}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
                          {tree.groupName}
                        </h2>
                        <span className="shrink-0 text-[10.5px] text-[#8BA399]">
                          {tree.lastUpdated}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#8BA399]">
                        {tree.themeLabel} · Host:{' '}
                        <span className="text-[#F7F3E9]">{tree.ownerName}</span>
                      </p>

                      <div className="mt-4 flex items-center gap-4 border-t border-[#F7F3E9]/8 pt-3 text-xs text-[#F7F3E9]/85">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                          {tree.activeContributorCount}{' '}
                          {tree.activeContributorCount === 1 ? 'Friend' : 'Friends'}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Gift className="h-3.5 w-3.5 text-[#D6AD43]" />
                          {tree.ornamentCount}{' '}
                          {tree.ornamentCount === 1 ? 'Decoration' : 'Decorations'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setInspectedTarget({ group: tree, rank: idx + 1 })
                      }
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[#D6AD43]/40 bg-[#D6AD43]/12 py-2.5 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#D6AD43] hover:text-[#061812]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Inspect 3D Tree
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {hasMore && !searchQuery.trim() && (
              <div className="mt-9 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="inline-flex items-center gap-2 rounded-full border border-[#D6AD43]/45 bg-[#071D17]/90 px-6 py-2.5 text-xs font-semibold text-[#F5D78E] hover:border-[#D6AD43] hover:bg-[#D6AD43] hover:text-[#061812] disabled:opacity-60"
                >
                  {isLoadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isLoadingMore ? 'Loading More...' : 'Load More Groups'}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {inspectedTarget && (
        <Suspense fallback={null}>
          <LeaderboardTreeModal
            group={inspectedTarget.group}
            rank={inspectedTarget.rank}
            onClose={() => setInspectedTarget(null)}
          />
        </Suspense>
      )}

      <LandingFooter />
    </div>
  );
}
