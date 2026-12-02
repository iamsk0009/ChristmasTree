import { lazy, Suspense } from 'react';

const SharedTreeCardPreview = lazy(() =>
  import('../../shared/SharedTreeCardPreview')
);

/**
 * Reuses the existing SharedTreeCardPreview 3D component so Friends Group Leaderboard
 * cards always display each group's latest saved 3D tree configuration.
 */
export default function LeaderboardTreePreview({
  groupConfig,
  isWinner = false,
  onInspectTree,
}) {
  return (
    <div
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
      <Suspense
        fallback={
          <div
            className={`w-full bg-[#04120E] ${
              isWinner ? 'h-68 sm:h-76' : 'h-56 sm:h-64'
            }`}
          />
        }
      >
        <SharedTreeCardPreview
          treeConfiguration={groupConfig?.treeConfiguration}
          decorations={groupConfig?.decorations}
          wishDecorations={groupConfig?.wishDecorations}
          topper={groupConfig?.topper}
          lighting={groupConfig?.lighting}
          heightClassName={isWinner ? 'h-68 sm:h-76' : 'h-56 sm:h-64'}
        />
      </Suspense>
    </div>
  );
}
