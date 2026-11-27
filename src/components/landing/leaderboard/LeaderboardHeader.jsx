function LaurelSprig({ flip = false }) {
  return (
    <svg
      viewBox="0 0 40 28"
      className={`h-6 w-8 text-[#D6AD43]/80 sm:h-7 sm:w-10 ${
        flip ? '-scale-x-100' : ''
      }`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M34 24C22 21 12 13 6 4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <ellipse cx="11" cy="7" rx="3.2" ry="1.6" transform="rotate(-30 11 7)" fill="currentColor" opacity="0.85" />
      <ellipse cx="16" cy="12" rx="3.4" ry="1.7" transform="rotate(-25 16 12)" fill="currentColor" opacity="0.85" />
      <ellipse cx="22" cy="17" rx="3.5" ry="1.7" transform="rotate(-20 22 17)" fill="currentColor" opacity="0.85" />
      <ellipse cx="29" cy="21" rx="3.3" ry="1.6" transform="rotate(-12 29 21)" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

export default function LeaderboardHeader() {
  return (
    <div className="lb-reveal mx-auto max-w-3xl text-center">
      <div className="flex items-center justify-center gap-3">
        <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#D6AD43]/60 sm:w-16" />
        <p className="text-[10.5px] font-semibold tracking-[0.26em] uppercase text-[#D6AD43]">
          Friends &amp; Community
        </p>
        <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#D6AD43]/60 sm:w-16" />
      </div>

      <div className="mt-3 flex items-center justify-center gap-2 sm:gap-3.5">
        <LaurelSprig />
        <h2 className="font-editorial text-3xl font-semibold tracking-tight text-[#F7F3E9] sm:text-5xl">
          Friends Group Leaderboard
        </h2>
        <LaurelSprig flip />
      </div>

      <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#F7F3E9]/72 sm:text-base">
        The more friends, the more Christmas magic. See which group decorates
        together.
      </p>
    </div>
  );
}
