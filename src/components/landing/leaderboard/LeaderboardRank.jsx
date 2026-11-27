const BADGE_THEMES = {
  1: {
    label: 'First Place — Gold Laurel Wreath',
    sizeClass: 'h-20 w-24',
    numberClass: 'text-3xl text-[#FDE68A]',
    primary: '#E6C35C',
    secondary: '#B48828',
    starFill: '#FDE68A',
    glowClass: 'bg-[#D6AD43]/28 motion-safe:animate-pulse',
    dropShadow: 'drop-shadow-[0_0_14px_rgba(214,173,67,0.65)]',
  },
  2: {
    label: 'Second Place — Silver Laurel Wreath',
    sizeClass: 'h-16 w-20',
    numberClass: 'text-2xl text-[#F1F5F9]',
    primary: '#E2E8F0',
    secondary: '#94A3B8',
    starFill: '#F1F5F9',
    glowClass: 'bg-[#CBD5E1]/18',
    dropShadow: 'drop-shadow-[0_0_10px_rgba(203,213,225,0.4)]',
  },
  3: {
    label: 'Third Place — Bronze Laurel Wreath',
    sizeClass: 'h-16 w-20',
    numberClass: 'text-2xl text-[#FCD34D]',
    primary: '#E08E45',
    secondary: '#9A5118',
    starFill: '#FBBF24',
    glowClass: 'bg-[#D97706]/20',
    dropShadow: 'drop-shadow-[0_0_10px_rgba(217,119,6,0.42)]',
  },
};

function LaurelWreathSvg({ rank, theme }) {
  const gradId = `laurel-grad-${rank}`;
  return (
    <svg
      viewBox="0 0 120 96"
      className={`${theme.sizeClass} ${theme.dropShadow} overflow-visible`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={theme.primary} />
          <stop offset="100%" stopColor={theme.secondary} />
        </linearGradient>
      </defs>

      {/* Three small stars in an arc above */}
      <g fill={theme.starFill}>
        <path d="M60 5L61.7 9.2L66.2 9.6L62.8 12.6L63.8 17L60 14.7L56.2 17L57.2 12.6L53.8 9.6L58.3 9.2Z" />
        <path
          d="M44 10L45.2 13L48.4 13.3L46 15.4L46.7 18.6L44 16.9L41.3 18.6L42 15.4L39.6 13.3L42.8 13Z"
          opacity="0.9"
        />
        <path
          d="M76 10L77.2 13L80.4 13.3L78 15.4L78.7 18.6L76 16.9L73.3 18.6L74 15.4L71.6 13.3L74.8 13Z"
          opacity="0.9"
        />
      </g>

      {/* Left laurel stem */}
      <path
        d="M52 84C31 79 20 62 21 44C22 33 28 24 37 19"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Left laurel leaves */}
      <g fill={`url(#${gradId})`}>
        <ellipse cx="44" cy="80" rx="5.5" ry="2.6" transform="rotate(-18 44 80)" />
        <ellipse cx="32" cy="73" rx="5.5" ry="2.6" transform="rotate(-38 32 73)" />
        <ellipse cx="23" cy="62" rx="5.5" ry="2.6" transform="rotate(-58 23 62)" />
        <ellipse cx="19" cy="49" rx="5.5" ry="2.6" transform="rotate(-78 19 49)" />
        <ellipse cx="21" cy="36" rx="5.2" ry="2.5" transform="rotate(-102 21 36)" />
        <ellipse cx="28" cy="25" rx="4.8" ry="2.3" transform="rotate(-126 28 25)" />
        <ellipse cx="37" cy="69" rx="4.5" ry="2.1" transform="rotate(-10 37 69)" opacity="0.82" />
        <ellipse cx="28" cy="56" rx="4.5" ry="2.1" transform="rotate(-30 28 56)" opacity="0.82" />
        <ellipse cx="26" cy="42" rx="4.3" ry="2" transform="rotate(-55 26 42)" opacity="0.82" />
      </g>

      {/* Right laurel stem */}
      <path
        d="M68 84C89 79 100 62 99 44C98 33 92 24 83 19"
        stroke={`url(#${gradId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Right laurel leaves */}
      <g fill={`url(#${gradId})`}>
        <ellipse cx="76" cy="80" rx="5.5" ry="2.6" transform="rotate(18 76 80)" />
        <ellipse cx="88" cy="73" rx="5.5" ry="2.6" transform="rotate(38 88 73)" />
        <ellipse cx="97" cy="62" rx="5.5" ry="2.6" transform="rotate(58 97 62)" />
        <ellipse cx="101" cy="49" rx="5.5" ry="2.6" transform="rotate(78 101 49)" />
        <ellipse cx="99" cy="36" rx="5.2" ry="2.5" transform="rotate(102 99 36)" />
        <ellipse cx="92" cy="25" rx="4.8" ry="2.3" transform="rotate(126 92 25)" />
        <ellipse cx="83" cy="69" rx="4.5" ry="2.1" transform="rotate(10 83 69)" opacity="0.82" />
        <ellipse cx="92" cy="56" rx="4.5" ry="2.1" transform="rotate(30 92 56)" opacity="0.82" />
        <ellipse cx="94" cy="42" rx="4.3" ry="2" transform="rotate(55 94 42)" opacity="0.82" />
      </g>
    </svg>
  );
}

export default function LeaderboardRank({ rank }) {
  const theme = BADGE_THEMES[rank] || BADGE_THEMES[3];

  return (
    <div
      className="relative z-20 mb-2.5 flex min-h-[5rem] items-end justify-center transition-transform duration-300 motion-reduce:transition-none hover:scale-105"
      aria-label={theme.label}
    >
      <div className="relative flex items-center justify-center">
        {/* Soft metallic aura */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-3 rounded-full blur-md ${theme.glowClass}`}
        />

        <LaurelWreathSvg rank={rank} theme={theme} />

        <span
          aria-label={`Rank ${rank}`}
          className={`absolute mt-2 font-editorial font-bold leading-none select-none ${theme.numberClass} ${theme.dropShadow}`}
        >
          {rank}
        </span>
      </div>
    </div>
  );
}
