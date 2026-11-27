import {
  Gift,
  Heart,
  Lightbulb,
  Palette,
  Share2,
  Sparkles,
  Star,
  TreePine,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectActiveSection,
  setActiveSection,
} from '../../features/configurator/configuratorSlice';
import {
  selectActiveCatalogId,
  setActiveCatalogId,
} from '../../features/ornaments/ornamentSlice';
import { GIFT_ITEMS, ORNAMENT_ITEMS } from '../../data/decorationCatalog';

const SIDEBAR_ITEMS = [
  { id: 'tree', label: 'Tree', Icon: TreePine, activePhase: true },
  { id: 'themes', label: 'Themes', Icon: Palette, activePhase: true },
  { id: 'decorate', label: 'Decorate', Icon: Sparkles, activePhase: false },
  { id: 'lights', label: 'Lights', Icon: Lightbulb, activePhase: false },
  { id: 'topper', label: 'Topper', Icon: Star, activePhase: false },
  { id: 'gifts', label: 'Gifts', Icon: Gift, activePhase: false },
  { id: 'wishes', label: 'Wishes', Icon: Heart, activePhase: false },
  { id: 'share', label: 'Share', Icon: Share2, activePhase: false },
];

export default function LeftSidebar({ onSelectCategory }) {
  const dispatch = useAppDispatch();
  const activeSection = useAppSelector(selectActiveSection);
  const activeCatalogId = useAppSelector(selectActiveCatalogId);

  const handleClick = (id) => {
    dispatch(setActiveSection(id));
    if (id === 'gifts' && !GIFT_ITEMS.some((g) => g.id === activeCatalogId)) {
      dispatch(setActiveCatalogId(GIFT_ITEMS[0].id));
    } else if (
      id === 'decorate' &&
      !ORNAMENT_ITEMS.some((o) => o.id === activeCatalogId)
    ) {
      dispatch(setActiveCatalogId(ORNAMENT_ITEMS[0].id));
    }
    onSelectCategory?.(id);
  };

  return (
    <aside
      aria-label="Customization categories"
      className="ct-scroll z-20 flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-[#D6AD43]/15 bg-[#061812]/92 px-2 py-1.5 backdrop-blur-xl lg:w-[78px] lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:border-b-0 lg:border-r lg:py-3"
    >
      {SIDEBAR_ITEMS.map(({ id, label, Icon, activePhase }) => {
        const active = activeSection === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleClick(id)}
            title={activePhase ? label : `${label} (Phase 04+)`}
            className={`
              relative flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-2.5 py-2
              text-[9.5px] font-medium transition-all duration-200 lg:w-full lg:px-1
              ${
                active
                  ? 'border border-[#D6AD43]/50 bg-[#D6AD43]/12 text-[#F7F3E9]'
                  : 'border border-transparent text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]'
              }
            `}
          >
            <Icon
              className={`h-4 w-4 ${
                active ? 'text-[#D6AD43]' : 'text-current'
              }`}
            />
            <span className="leading-none">{label}</span>
          </button>
        );
      })}
    </aside>
  );
}
