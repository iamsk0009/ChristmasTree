import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  Compass,
  Eye,
  Gift,
  Globe,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAppSelector } from '../app/hooks';
import { selectPublicSharedTrees } from '../features/savedTrees/savedTreesSlice';
import TopNav from '../components/ui/TopNav';
import LandingFooter from '../components/landing/LandingFooter';
import ChristmasScene from '../components/canvas/ChristmasScene';
import villageBg from '../assets/backgrounds/christmas-village 2.png';

const SharedTreeCardPreview = lazy(() =>
  import('../components/shared/SharedTreeCardPreview')
);

export default function ExplorePage() {
  const publicTrees = useAppSelector(selectPublicSharedTrees);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('contributors'); // 'contributors' | 'recent' | 'decorations'
  const [inspectTree, setInspectTree] = useState(null);

  const filteredTrees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = publicTrees.filter((t) => {
      if (!q) return true;
      return (
        t.groupName.toLowerCase().includes(q) ||
        t.themeLabel.toLowerCase().includes(q) ||
        t.ownerName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'recent') return (b.updatedTs || 0) - (a.updatedTs || 0);
      if (sortBy === 'decorations') {
        return (b.decorations?.length || 0) - (a.decorations?.length || 0);
      }
      return (b.contributors?.length || 0) - (a.contributors?.length || 0);
    });
  }, [publicTrees, searchQuery, sortBy]);

  return (
    <div className="relative flex min-h-screen flex-col bg-[#041418] text-[#F7F3E9]">
      <img
        src={villageBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-15"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#041418]/75 via-[#041418]/90 to-[#041418]" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        {/* Header */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/30 bg-[#D6AD43]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6AD43]">
            <Compass className="h-3.5 w-3.5" />
            Community Showcase
          </span>
          <h1 className="mt-3 font-editorial text-4xl font-semibold text-[#F7F3E9] sm:text-5xl">
            Explore Public Trees
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#8BA399] sm:text-sm">
            Discover public Christmas trees decorated together by friend groups. Rotate any tree in 3D and see who added each ornament.
          </p>
        </div>

        {/* Search & Sort Controls */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8BA399]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search public groups, themes, or hosts..."
              className="w-full rounded-full border border-[#F7F3E9]/12 bg-[#071C16]/85 py-2.5 pl-10 pr-4 text-xs text-[#F7F3E9] placeholder-[#8BA399] outline-none focus:border-[#D6AD43]/50"
            />
          </div>

          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-3.5 w-3.5 text-[#D6AD43]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort public trees"
              className="rounded-full border border-[#F7F3E9]/12 bg-[#071C16]/90 px-4 py-2 text-xs text-[#F7F3E9] outline-none focus:border-[#D6AD43]/50"
            >
              <option value="contributors">Most Contributors</option>
              <option value="recent">Recently Updated</option>
              <option value="decorations">Most Decorations</option>
            </select>
          </div>
        </div>

        {/* Grid */}
        {filteredTrees.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-[#D6AD43]/20 bg-[#061914]/80 p-12 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-[#D6AD43]" />
            <h2 className="mt-3 font-editorial text-2xl font-semibold text-[#F7F3E9]">
              No public trees match your search
            </h2>
            <p className="mt-1 text-xs text-[#8BA399]">
              Try clearing your search or publish one of your own shared trees from My Trees.
            </p>
            <Link
              to="/my-trees"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#D6AD43] px-5 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
            >
              Go to My Trees
            </Link>
          </div>
        ) : (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTrees.map((tree) => (
              <article
                key={tree.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-[#D6AD43]/25 bg-[#061914]/90 shadow-[0_20px_50px_rgba(0,0,0,0.4)] transition-all hover:-translate-y-0.5 hover:border-[#D6AD43]/50"
              >
                <div className="relative h-60 border-b border-[#D6AD43]/15 bg-[#041214]">
                  <Suspense
                    fallback={
                      <div className="flex h-full items-center justify-center text-xs text-[#8BA399]">
                        Loading 3D preview...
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

                  <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300 backdrop-blur-md">
                    <Globe className="h-3 w-3" />
                    Public
                  </span>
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
                      {tree.themeLabel} · Host: <span className="text-[#F7F3E9]">{tree.ownerName}</span>
                    </p>

                    <div className="mt-4 flex items-center gap-4 border-t border-[#F7F3E9]/8 pt-3 text-xs text-[#F7F3E9]/85">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                        {tree.contributors.length} Friends
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Gift className="h-3.5 w-3.5 text-[#D6AD43]" />
                        {tree.decorations.length} Decorations
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectTree(tree)}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[#D6AD43]/40 bg-[#D6AD43]/12 py-2.5 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#D6AD43] hover:text-[#061812]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect 3D Tree
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Read-Only 3D Inspection Modal */}
      {inspectTree && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect ${inspectTree.groupName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <div className="relative flex h-[82vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#D6AD43]/40 bg-[#051613] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#D6AD43]/20 px-5 py-3.5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
                    {inspectTree.groupName}
                  </h2>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                    Read-Only Showcase
                  </span>
                </div>
                <p className="text-[11px] text-[#8BA399]">
                  Drag to rotate, scroll to zoom, and click any ornament to see who added it.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectTree(null)}
                aria-label="Close inspection modal"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/15 text-[#F7F3E9]/80 hover:border-[#D6AD43]/50 hover:text-[#D6AD43]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative min-h-0 flex-1">
              <ChristmasScene sharedTree={inspectTree} readOnly />
            </div>
          </div>
        </div>
      )}

      <LandingFooter />
    </div>
  );
}
