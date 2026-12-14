import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import {
  getCachedPublicOrnaments,
  loadPublicOrnamentsCached,
  sanitizePublicDecorations,
} from './publicOrnamentCache';

const SharedTreeCardPreview = lazy(() =>
  import('../../shared/SharedTreeCardPreview')
);

/**
 * Interactive-ready 3D leaderboard card preview reusing SharedTreeCardPreview.
 * Lazy-mounts and fetches sanitized publicLeaderboard/{treeId}/ornaments only
 * when near the viewport, while keeping demo trees completely local.
 */
export default function LeaderboardTreePreview({
  groupConfig,
  isWinner = false,
  heightClassName,
  onInspectTree,
}) {
  const containerRef = useRef(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [decorations, setDecorations] = useState(() => {
    const preset = sanitizePublicDecorations(groupConfig?.decorations);
    if (preset.length > 0) return preset;
    const treeId = groupConfig?.id || groupConfig?.sharedTreeId || null;
    return (!groupConfig?.isDemo && getCachedPublicOrnaments(treeId)) || [];
  });

  const resolvedHeight =
    heightClassName || (isWinner ? 'h-68 sm:h-76' : 'h-56 sm:h-64');
  const treeId = groupConfig?.id || groupConfig?.sharedTreeId || null;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNearViewport(true);
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const preset = sanitizePublicDecorations(groupConfig?.decorations);
    if (preset.length > 0) {
      setDecorations(preset);
      return undefined;
    }

    if (groupConfig?.isDemo || !treeId || groupConfig?.ornamentCount === 0) {
      setDecorations([]);
      return undefined;
    }

    const cached = getCachedPublicOrnaments(treeId);
    if (cached) {
      setDecorations(cached);
      return undefined;
    }

    if (!isNearViewport) return undefined;

    let cancelled = false;
    loadPublicOrnamentsCached(treeId, { limitCount: 500 })
      .then((items) => {
        if (!cancelled) setDecorations(items);
      })
      .catch(() => {
        if (!cancelled) setDecorations([]);
      });

    return () => {
      cancelled = true;
    };
  }, [groupConfig, treeId, isNearViewport]);

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      aria-label={`Inspect ${groupConfig?.groupName || 'group'} 3D tree`}
      onClick={() => onInspectTree?.(groupConfig)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onInspectTree?.(groupConfig);
        }
      }}
      className="group/preview relative w-full cursor-pointer overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-[#D6AD43]"
    >
      {isNearViewport ? (
        <Suspense
          fallback={
            <div
              className={`${resolvedHeight} w-full animate-pulse bg-[#04120E]`}
            />
          }
        >
          <SharedTreeCardPreview
            treeConfiguration={groupConfig?.treeConfiguration}
            decorations={decorations}
            wishDecorations={[]}
            topper={groupConfig?.topper}
            lighting={groupConfig?.lighting}
            heightClassName={resolvedHeight}
            enableOrbitControls={false}
          />
        </Suspense>
      ) : (
        <div className={`${resolvedHeight} w-full bg-[#04120E]`} />
      )}

      <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/40 bg-[#041411]/80 px-2.5 py-1 text-[10px] font-medium text-[#F5D78E] opacity-0 backdrop-blur-md transition-opacity group-hover/preview:opacity-100 group-focus-visible/preview:opacity-100">
        <Eye className="h-3 w-3" />
        Inspect 3D
      </span>
    </div>
  );
}
