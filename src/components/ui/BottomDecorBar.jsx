import { Bell, Circle, Gift, Ribbon, Sparkles, Star, User } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectActiveCatalogId,
  selectActiveDecorCategory,
  setActiveCatalogId,
  setActiveCategory,
} from '../../features/ornaments/ornamentSlice';
import {
  selectActiveSection,
  setActiveSection,
} from '../../features/configurator/configuratorSlice';
import {
  DECOR_CATEGORIES,
  GIFT_ITEMS,
  ORNAMENT_ITEMS,
} from '../../data/decorationCatalog';

const CATEGORY_ICONS = {
  all: Sparkles,
  balls: Circle,
  bells: Bell,
  stars: Star,
  figures: User,
  ribbons: Ribbon,
};

export default function BottomDecorBar({
  onOpenDecorate,
  isSidebarOpen = true,
}) {
  const dispatch = useAppDispatch();
  const activeSection = useAppSelector(selectActiveSection);
  const activeCategory = useAppSelector(selectActiveDecorCategory);
  const activeCatalogId = useAppSelector(selectActiveCatalogId);

  const isGiftsMode =
    activeSection === 'gifts' || activeSection === 'ornaments';

  const visibleItems = isGiftsMode
    ? GIFT_ITEMS
    : activeCategory === 'all'
      ? ORNAMENT_ITEMS
      : ORNAMENT_ITEMS.filter((d) => d.category === activeCategory);

  const handleSelectCategory = (catId) => {
    dispatch(setActiveCategory(catId));
    dispatch(setActiveSection('decorate'));
    onOpenDecorate?.();
  };

  const handleSelectItem = (itemId) => {
    dispatch(setActiveCatalogId(itemId));
    dispatch(setActiveSection(isGiftsMode ? 'gifts' : 'decorate'));
    onOpenDecorate?.();
  };

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-2.5 z-20 flex-col items-center gap-2 px-3 pb-[env(safe-area-inset-bottom)] transition-[padding] duration-300 ${
        isSidebarOpen ? 'hidden lg:flex lg:pr-[330px]' : 'flex'
      }`}
    >
      {/* Row 1: Compact quick-arm item strip */}
      <div className="pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full border border-[#D6AD43]/25 bg-[#061812]/88 px-3 py-1.5 shadow-lg backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {visibleItems.map((item) => {
          const active = activeCatalogId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectItem(item.id)}
              title={`Click ${isGiftsMode ? 'snowy ground' : 'tree'} to place ${item.name}`}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-all ${
                active
                  ? 'border border-[#D6AD43]/60 bg-[#D6AD43]/15 text-[#F7F3E9]'
                  : 'border border-transparent text-[#8BA399] hover:text-[#F7F3E9]'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: item.defaultColor }}
              />
              <span>{item.name}</span>
            </button>
          );
        })}
      </div>

      {/* Category tabs (Decorations only; Gifts has no category tabs) */}
      {!isGiftsMode && (
        <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#D6AD43]/25 bg-[#061812]/90 px-2.5 py-1.5 shadow-xl backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {DECOR_CATEGORIES.map(({ id, label }) => {
            const Icon = CATEGORY_ICONS[id] || Sparkles;
            const active = activeCategory === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectCategory(id)}
                className={`
                  flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium
                  transition-colors duration-200
                  ${
                    active
                      ? 'bg-[#D6AD43] text-[#071C16]'
                      : 'text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]'
                  }
                `}
              >
                <Icon className="h-3 w-3" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {isGiftsMode && (
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[#D6AD43]/25 bg-[#061812]/90 px-3 py-1 text-[11px] font-medium text-[#D6AD43] shadow-xl backdrop-blur-xl">
          <Gift className="h-3 w-3" />
          <span>Holiday Gifts · Click ground around tree</span>
        </div>
      )}
    </div>
  );
}
