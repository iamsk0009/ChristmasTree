import { Sparkles, Users } from 'lucide-react';

const BAR_COLORS = {
  1: 'from-[#E6C35C] via-[#D6AD43] to-[#C2982E]',
  2: 'from-[#E2E8F0] to-[#94A3B8]',
  3: 'from-[#F59E0B] to-[#B45309]',
};

export default function ContributorStats({
  groupName,
  uniqueContributorCount,
  contributionCount,
  highestContributorCount,
  rank,
}) {
  const ratio =
    highestContributorCount > 0
      ? Math.min(
          100,
          Math.round((uniqueContributorCount / highestContributorCount) * 100)
        )
      : 0;

  const barGradient = BAR_COLORS[rank] || BAR_COLORS[3];

  return (
    <div className="px-5 pb-5 pt-2 text-center">
      <h3 className="font-editorial text-2xl font-semibold tracking-wide text-[#F7F3E9]">
        {groupName}
      </h3>

      <div className="mt-2.5 flex flex-col items-center gap-1 text-xs">
        <span className="flex items-center gap-1.5 font-medium text-[#F7F3E9]/90">
          <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
          {uniqueContributorCount} Friends Contributed
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-[#8BA399]">
          <Sparkles className="h-3 w-3 text-[#D6AD43]/75" />
          {contributionCount} Decorations Added
        </span>
      </div>

      {/* Proportional progress indicator relative to the current leader */}
      <div
        role="progressbar"
        aria-label={`${groupName} contributor ratio relative to leader`}
        aria-valuemin={0}
        aria-valuemax={highestContributorCount}
        aria-valuenow={uniqueContributorCount}
        className="mx-auto mt-3.5 h-2 w-full max-w-[220px] overflow-hidden rounded-full bg-[#031214]/90 ring-1 ring-[#F7F3E9]/10"
      >
        <div
          className={`lb-bar h-full rounded-full bg-gradient-to-r transition-all duration-700 ${barGradient}`}
          style={{ width: `${ratio}%` }}
        />
      </div>
    </div>
  );
}
