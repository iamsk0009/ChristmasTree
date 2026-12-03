import LeaderboardCard from './LeaderboardCard';

export default function LeaderboardPodium({ topThree, onInspectTree }) {
  if (!topThree || topThree.length === 0) return null;

  const first = topThree[0];
  const second = topThree[1];
  const third = topThree[2];
  const highest = first.uniqueContributorCount;

  const gridColsClass =
    topThree.length === 1
      ? 'mx-auto max-w-md grid-cols-1'
      : topThree.length === 2
        ? 'mx-auto max-w-4xl grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-3';

  return (
    <div className={`mt-7 grid items-end gap-6 sm:mt-8 md:gap-5 lg:gap-6 ${gridColsClass}`}>
      {second && (
        <LeaderboardCard
          group={second}
          rank={2}
          highestContributorCount={highest}
          orderClass={topThree.length === 2 ? 'order-2 md:order-2' : 'order-2 md:order-1'}
          onInspectTree={onInspectTree}
        />
      )}

      {first && (
        <LeaderboardCard
          group={first}
          rank={1}
          highestContributorCount={highest}
          orderClass={topThree.length === 2 ? 'order-1 md:order-1' : 'order-1 md:order-2'}
          onInspectTree={onInspectTree}
        />
      )}

      {third && (
        <LeaderboardCard
          group={third}
          rank={3}
          highestContributorCount={highest}
          orderClass="order-3 md:order-3"
          onInspectTree={onInspectTree}
        />
      )}
    </div>
  );
}
