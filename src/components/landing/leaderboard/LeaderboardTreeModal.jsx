import { lazy, Suspense, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Users, X } from 'lucide-react';

const SharedTreeCardPreview = lazy(() =>
  import('../../shared/SharedTreeCardPreview')
);

export default function LeaderboardTreeModal({ group, rank, onClose }) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  if (!group) return null;

  const targetShareId = group.shareId || group.id;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tree-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#D6AD43]/45 bg-[#041815] shadow-[0_28px_80px_rgba(0,0,0,0.7)]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#F7F3E9]/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6AD43] bg-[#0B291F] font-editorial text-lg font-bold text-[#D6AD43]">
              {rank}
            </span>
            <div>
              <h3
                id="tree-modal-title"
                className="font-editorial text-2xl font-semibold text-[#F7F3E9]"
              >
                {group.groupName}
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#8BA399]">
                <span className="flex items-center gap-1 text-[#F7F3E9]/85">
                  <Users className="h-3 w-3 text-[#D6AD43]" />
                  {group.uniqueContributorCount} Friends Contributed
                </span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-[#D6AD43]/75" />
                  {group.contributionCount} Decorations Added
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tree preview"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#061812] text-[#8BA399] transition-colors hover:border-[#D6AD43]/50 hover:text-[#F7F3E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive 3D Viewport */}
        <div className="relative w-full">
          <Suspense
            fallback={
              <div className="h-[380px] w-full bg-[#031012] sm:h-[440px]" />
            }
          >
            <SharedTreeCardPreview
              treeConfiguration={group.treeConfiguration}
              decorations={group.decorations}
              wishDecorations={group.wishDecorations}
              topper={group.topper}
              lighting={group.lighting}
              heightClassName="h-[380px] sm:h-[440px]"
              enableOrbitControls
            />
          </Suspense>

          <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/10 bg-black/45 px-3 py-1 text-[10px] tracking-widest uppercase text-white/55 backdrop-blur-sm">
            Drag to rotate · Scroll to zoom
          </span>
        </div>

        <div className="flex items-center justify-between border-t border-[#F7F3E9]/10 bg-[#051B16] px-6 py-3.5">
          <span className="text-[11px] text-[#8BA399]">
            Theme: <strong className="text-[#F5D78E]">{group.themeLabel || 'Classic'}</strong>
          </span>
          {targetShareId && (
            <Link
              to={`/tree/${targetShareId}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D6AD43] px-4 py-1.5 text-xs font-semibold text-[#061812] hover:brightness-105"
            >
              <span>Open Group Tree</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
