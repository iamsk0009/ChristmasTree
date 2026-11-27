import { useRef } from 'react';
import { ChevronLeft, ChevronRight, TreePine } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  resetTreeColor,
  selectColorModified,
  selectTreeColor,
  setTreeColor,
} from '../../features/tree/treeSlice';

/**
 * Genuine appearance presets supported by the single downloaded GLB model.
 * Selecting a preset updates the real Redux foliage color / original reset.
 */
const TREE_PRESETS = [
  { id: 'original', label: 'Original GLB', color: '#2F6E39', isOriginal: true },
  { id: 'classic', label: 'Classic Fir', color: '#176B38' },
  { id: 'spruce', label: 'Deep Spruce', color: '#0F4C29' },
  { id: 'blue-pine', label: 'Blue Pine', color: '#1B5E5A' },
  { id: 'sage', label: 'Alpine Sage', color: '#2D6A4F' },
  { id: 'frosted', label: 'Frosted Pine', color: '#3A7A6A' },
  { id: 'midnight', label: 'Midnight', color: '#0B2E1A' },
];

export default function TreeCarousel() {
  const dispatch = useAppDispatch();
  const color = useAppSelector(selectTreeColor);
  const colorModified = useAppSelector(selectColorModified);
  const trackRef = useRef(null);

  const scrollByAmount = (dir) => {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({ left: dir * 160, behavior: 'smooth' });
  };

  return (
    <div className="flex items-center justify-center gap-2.5">
      <button
        type="button"
        onClick={() => scrollByAmount(-1)}
        aria-label="Previous presets"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/25 bg-[#071C16]/80 text-[#F7F3E9]/70 backdrop-blur-md transition-colors hover:border-[#D6AD43]/60 hover:text-[#D6AD43]"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div
        ref={trackRef}
        className="ct-scroll flex max-w-[72vw] items-center gap-2 overflow-x-auto px-1 py-1 sm:max-w-[560px]"
      >
        {TREE_PRESETS.map((preset) => {
          const active = preset.isOriginal
            ? !colorModified
            : colorModified &&
              color.toLowerCase() === preset.color.toLowerCase();

          return (
            <button
              key={preset.id}
              type="button"
              title={`${preset.label} (GLB Appearance)`}
              onClick={() =>
                preset.isOriginal
                  ? dispatch(resetTreeColor())
                  : dispatch(setTreeColor(preset.color))
              }
              className={`
                group flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-1
                rounded-xl border backdrop-blur-md transition-all duration-200 sm:h-16 sm:w-16
                ${
                  active
                    ? 'scale-105 border-[#D6AD43] bg-[#0B291F]/90 shadow-[0_0_16px_rgba(214,173,67,0.28)]'
                    : 'border-white/10 bg-[#071C16]/75 hover:border-[#D6AD43]/40 hover:bg-[#0B291F]/80'
                }
              `}
            >
              <TreePine
                className="h-6 w-6 transition-transform duration-200 group-hover:scale-110 sm:h-7 sm:w-7"
                style={{ color: preset.color }}
              />
              <span
                className={`max-w-[52px] truncate text-[8.5px] font-medium tracking-wide ${
                  active ? 'text-[#D6AD43]' : 'text-[#F7F3E9]/55'
                }`}
              >
                {preset.label.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => scrollByAmount(1)}
        aria-label="Next presets"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/25 bg-[#071C16]/80 text-[#F7F3E9]/70 backdrop-blur-md transition-colors hover:border-[#D6AD43]/60 hover:text-[#D6AD43]"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
