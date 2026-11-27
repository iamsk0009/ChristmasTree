import { lazy, Suspense } from 'react';
import LeaderboardRank from './LeaderboardRank';
import ContributorStats from './ContributorStats';

const LeaderboardTreePreview = lazy(() => import('./LeaderboardTreePreview'));

const CARD_THEMES = {
  1: 'border-[#D6AD43]/80 bg-[#061C15]/88 shadow-[0_0_50px_rgba(214,173,67,0.25)] md:scale-[1.03] md:-translate-y-2',
  2: 'border-[#CBD5E1]/35 bg-[#051812]/82 shadow-[0_18px_40px_rgba(0,0,0,0.48)]',
  3: 'border-[#D97706]/40 bg-[#051812]/82 shadow-[0_18px_40px_rgba(0,0,0,0.48)]',
};

export default function LeaderboardCard({
  group,
  rank,
  highestContributorCount,
  orderClass = '',
  onInspectTree,
}) {
  const isWinner = rank === 1;
  const cardTheme = CARD_THEMES[rank] || CARD_THEMES[3];

  return (
    <article
      className={`lb-card flex flex-col items-center transition-transform duration-300 hover:-translate-y-1.5 ${orderClass}`}
    >
      <LeaderboardRank rank={rank} />

      <div
        className={`relative w-full overflow-hidden rounded-2xl border backdrop-blur-md ${cardTheme}`}
      >
        {isWinner && (
          <>
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(214,173,67,0.16),transparent_65%)]" />
            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-[#D6AD43]/35 motion-safe:animate-pulse" />
          </>
        )}

        <Suspense
          fallback={
            <div
              className={`flex w-full items-center justify-center ${
                isWinner ? 'h-68 sm:h-76' : 'h-56 sm:h-64'
              }`}
            />
          }
        >
          <LeaderboardTreePreview
            groupConfig={group}
            isWinner={isWinner}
            onInspectTree={(g) => onInspectTree?.(g, rank)}
          />
        </Suspense>

        <ContributorStats
          groupName={group.groupName}
          uniqueContributorCount={group.uniqueContributorCount}
          contributionCount={group.contributionCount}
          highestContributorCount={highestContributorCount}
          rank={rank}
        />
      </div>
    </article>
  );
}
