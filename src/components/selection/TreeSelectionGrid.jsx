import { useRef } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { TREE_OPTIONS } from '../../data/selectionCatalog';

export default function TreeSelectionGrid({ selectedTreeId, onSelectTree }) {
  const trackRef = useRef(null);

  const scrollByCard = (dir) => {
    const track = trackRef.current;
    if (!track) return;
    const step = Math.max(200, Math.round(track.clientWidth / 3));
    track.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section aria-labelledby="tree-carousel-heading" className="reveal-block">
      <h2
        id="tree-carousel-heading"
        className="mb-2.5 text-center font-editorial text-2xl font-semibold tracking-wide text-[#F7F3E9] sm:text-[26px]"
      >
        Choose Your Tree
      </h2>

      <div className="relative flex items-center gap-2 sm:gap-3">
        {/* Previous arrow */}
        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          aria-label="Previous tree styles"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#061A18]/90 text-[#F7F3E9]/75 transition-colors hover:border-[#D6AD43]/60 hover:text-[#D6AD43]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* Horizontal 3-card viewport on desktop, swipeable on mobile (hidden scrollbar) */}
        <div
          ref={trackRef}
          className="flex flex-1 snap-x snap-mandatory gap-3.5 overflow-x-auto scroll-smooth px-1 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TREE_OPTIONS.map((tree) => {
            const active = selectedTreeId === tree.id;
            return (
              <button
                key={tree.id}
                type="button"
                onClick={() => onSelectTree(tree)}
                aria-pressed={active}
                title={tree.name}
                className={`
                  group relative shrink-0 snap-start overflow-hidden rounded-2xl border
                  bg-[#051816] text-left transition-all duration-250
                  w-[62%] sm:w-[44%] md:w-[calc((100%-24px)/3)]
                  ${
                    active
                      ? 'scale-[1.02] border-[#D6AD43] shadow-[0_0_22px_rgba(214,173,67,0.38)] ring-1 ring-[#D6AD43]/50'
                      : 'border-[#F7F3E9]/12 opacity-85 hover:border-[#D6AD43]/45 hover:opacity-100'
                  }
                `}
              >
                <div className="relative flex h-52 w-full items-center justify-center overflow-hidden bg-[#061a19] p-2.5 pb-8 sm:h-56">
                  <img
                    src={tree.previewImage}
                    alt={tree.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  {/* Soft edge blend into dark emerald card */}
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_58%,rgba(5,24,22,0.75)_100%)]" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#041412]/95 via-[#041412]/60 to-transparent" />

                  {active && (
                    <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#D6AD43] text-[#071C16] shadow">
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </span>
                  )}

                  <span
                    className={`absolute inset-x-2 bottom-2.5 text-center text-xs font-medium tracking-wide ${
                      active ? 'text-[#F7F3E9]' : 'text-[#F7F3E9]/80'
                    }`}
                  >
                    {tree.shortName}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Next arrow */}
        <button
          type="button"
          onClick={() => scrollByCard(1)}
          aria-label="Next tree styles"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#061A18]/90 text-[#F7F3E9]/75 transition-colors hover:border-[#D6AD43]/60 hover:text-[#D6AD43]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
