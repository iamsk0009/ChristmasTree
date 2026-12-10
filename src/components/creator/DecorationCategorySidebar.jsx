import {
  ChevronRight,
  Gift,
  Layers,
  Lightbulb,
  Snowflake,
  Sparkles,
  Star,
} from 'lucide-react';

export const DECORATION_CATEGORIES = [
  { id: 'ornaments', label: 'Ornaments', Icon: Sparkles },
  { id: 'lights', label: 'Lights', Icon: Lightbulb },
  { id: 'gifts', label: 'Gifts', Icon: Gift },
  { id: 'topper', label: 'Topper', Icon: Star },
  { id: 'snow', label: 'Snow', Icon: Snowflake },
  { id: 'my-decorations', label: 'My Decorations', Icon: Layers },
];

export default function DecorationCategorySidebar({
  activeCategory = 'ornaments',
  onSelectCategory,
  isShared = false,
}) {
  const visibleCategories = isShared
    ? DECORATION_CATEGORIES.filter((cat) => cat.id !== 'my-decorations')
    : DECORATION_CATEGORIES;

  return (
    <nav
      aria-label="Decoration categories"
      className="ct-emerald-glass pointer-events-auto hidden lg:flex w-[236px] flex-col gap-1.5 rounded-2xl p-2.5"
    >
      {visibleCategories.map(({ id, label, Icon }) => {
        const active = activeCategory === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectCategory?.(id)}
            aria-pressed={active}
            className={`group flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-all duration-200 ${
              active
                ? 'bg-gradient-to-r from-[#E7C35B] via-[#D6AD43] to-[#C9A64B] font-semibold text-[#031A14] shadow-[0_6px_18px_rgba(201,166,75,0.28)]'
                : 'border border-white/[0.06] bg-white/[0.04] text-[#E2ECE8] hover:border-[#C9A64B]/35 hover:bg-white/[0.09] hover:text-[#F7F3E9]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  active
                    ? 'text-[#061812]'
                    : 'text-[#D6AD43] group-hover:text-[#F5D78E]'
                }`}
              />
              <span>{label}</span>
            </span>
            <ChevronRight
              className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                active
                  ? 'translate-x-0.5 text-[#061812]'
                  : 'text-[#8BA399] group-hover:translate-x-0.5 group-hover:text-[#F5D78E]'
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
