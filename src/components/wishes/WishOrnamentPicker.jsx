import { useState } from 'react';
import {
  Bell,
  Check,
  Circle,
  Ribbon,
  Snowflake,
  Sparkles,
  Star,
} from 'lucide-react';
import { DECOR_CATEGORIES, ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import OrnamentVisual from './OrnamentVisual';

export const ORNAMENT_SHAPE_ICONS = {
  bauble: Circle,
  bell: Bell,
  star: Star,
  snowman: Snowflake,
  candycane: Sparkles,
  bow: Ribbon,
};

export default function WishOrnamentPicker({
  selectedOrnamentId,
  onSelectOrnament,
  error,
}) {
  const [activeCategory, setActiveCategory] = useState('all');

  const visibleOrnaments =
    activeCategory === 'all'
      ? ORNAMENT_ITEMS
      : ORNAMENT_ITEMS.filter((item) => item.category === activeCategory);

  const selectedItem =
    ORNAMENT_ITEMS.find((item) => item.id === selectedOrnamentId) || null;

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]">
          Step 1 · Choose Your Ornament
        </p>
        <p className="mt-1 text-xs text-[#8BA399]">
          Pick one free ornament to hang on the shared Christmas tree with your wish.
        </p>
      </div>

      {/* Larger Featured Preview of Selected Ornament */}
      {selectedItem && (
        <div className="flex items-center gap-4 rounded-2xl border border-[#D6AD43]/45 bg-gradient-to-r from-[#0A251D] to-[#051816] px-4 py-3 shadow-[0_0_24px_rgba(214,173,67,0.16)]">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#D6AD43]/30 bg-[#04120F]">
            <OrnamentVisual ornamentId={selectedItem.id} size={56} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]">
              Selected Ornament
            </span>
            <h3 className="truncate font-editorial text-lg font-semibold text-[#F7F3E9]">
              {selectedItem.name}
            </h3>
            <p className="text-[11px] text-[#8BA399]">
              Free · Will appear on the 3D Christmas tree
            </p>
          </div>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:pb-0">
        {DECOR_CATEGORIES.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-[#D6AD43] text-[#071C16]'
                  : 'border border-[#F7F3E9]/12 bg-[#051816]/80 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Responsive 11-Ornament Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {visibleOrnaments.map((item) => {
          const selected = selectedOrnamentId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectOrnament(item.id)}
              aria-pressed={selected}
              className={`group relative flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition-all ${
                selected
                  ? 'border-[#D6AD43] bg-[#D6AD43]/15 text-[#F7F3E9] shadow-[0_0_20px_rgba(214,173,67,0.22)]'
                  : 'border-[#F7F3E9]/12 bg-[#051816]/85 text-[#8BA399] hover:border-[#D6AD43]/45 hover:text-[#F7F3E9]'
              }`}
            >
              {selected && (
                <span className="absolute right-2 top-2 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#D6AD43] text-[#061812]">
                  <Check className="h-3 w-3 stroke-[2.5]" />
                </span>
              )}

              <div className="transition-transform duration-200 group-hover:scale-105">
                <OrnamentVisual ornamentId={item.id} size={46} />
              </div>

              <div className="min-w-0">
                <span className="block truncate text-[11.5px] font-semibold">
                  {item.name}
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-[9.5px] uppercase tracking-wider text-[#D6AD43]/90">
                  Free
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}
