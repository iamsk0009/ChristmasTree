import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import villageBg from '../../assets/backgrounds/christmas-village.png';

const GALLERY_ITEMS = [
  {
    id: 'classic-christmas',
    title: 'Classic Christmas',
    subtitle: 'Deep evergreen, crimson & warm gold',
    treeColor: '#176B38',
    ornamentColors: ['#D6AD43', '#B91C1C', '#F7F3E9'],
    backdropTint: 'from-[#1a3324]/70 via-[#0a1d14]/65 to-[#06140e]/95',
  },
  {
    id: 'winter-snow',
    title: 'Winter Snow',
    subtitle: 'Frosted pine & silver starlight',
    treeColor: '#4E827D',
    ornamentColors: ['#E2E8F0', '#93C5FD', '#F7F3E9'],
    backdropTint: 'from-[#173047]/70 via-[#0d1f30]/65 to-[#07121c]/95',
  },
  {
    id: 'golden-glow',
    title: 'Golden Glow',
    subtitle: 'Champagne lights & amber warmth',
    treeColor: '#1E5631',
    ornamentColors: ['#FDE68A', '#D6AD43', '#F59E0B'],
    backdropTint: 'from-[#332612]/70 via-[#1c160b]/65 to-[#0d0a06]/95',
  },
  {
    id: 'candy-christmas',
    title: 'Candy Christmas',
    subtitle: 'Playful peppermint & festive cheer',
    treeColor: '#2D6A4F',
    ornamentColors: ['#FB7185', '#F7F3E9', '#D6AD43'],
    backdropTint: 'from-[#381622]/70 via-[#1d0c13]/65 to-[#0d0609]/95',
  },
];

function IllustrativeTreeCard({ item }) {
  return (
    <article className="group relative w-[270px] shrink-0 overflow-hidden rounded-2xl border border-[#D6AD43]/20 bg-[#071C16] transition-all duration-300 hover:-translate-y-1.5 hover:border-[#D6AD43]/55 hover:shadow-[0_20px_45px_rgba(0,0,0,0.45)] sm:w-[290px]">
      {/* Illustrative preview backdrop */}
      <div className="relative h-64 w-full overflow-hidden">
        <img
          src={villageBg}
          alt={`${item.title} illustrative preview`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center opacity-55 transition-transform duration-500 group-hover:scale-105"
        />
        <div
          className={`absolute inset-0 bg-gradient-to-b ${item.backdropTint}`}
        />

        {/* Illustrative layered evergreen silhouette */}
        <div className="relative z-10 flex h-full flex-col items-center justify-center pt-3">
          <svg
            viewBox="0 0 120 150"
            className="h-40 w-32 drop-shadow-[0_12px_20px_rgba(0,0,0,0.55)] transition-transform duration-300 group-hover:scale-105"
            aria-hidden="true"
          >
            {/* Star */}
            <polygon
              points="60,6 63.5,14 72,14.5 65.5,20 67.5,28 60,23.5 52.5,28 54.5,20 48,14.5 56.5,14"
              fill="#D6AD43"
            />
            {/* Trunk */}
            <rect x="54" y="122" width="12" height="18" rx="2" fill="#4E3524" />
            {/* Foliage tiers */}
            <polygon points="60,22 36,56 84,56" fill={item.treeColor} />
            <polygon points="60,42 28,84 92,84" fill={item.treeColor} />
            <polygon points="60,66 18,124 102,124" fill={item.treeColor} />
            {/* Illustrative ornament dots */}
            <circle cx="54" cy="48" r="3" fill={item.ornamentColors[0]} />
            <circle cx="67" cy="52" r="2.8" fill={item.ornamentColors[1]} />
            <circle cx="46" cy="74" r="3.2" fill={item.ornamentColors[2]} />
            <circle cx="64" cy="70" r="3" fill={item.ornamentColors[0]} />
            <circle cx="75" cy="78" r="2.8" fill={item.ornamentColors[1]} />
            <circle cx="38" cy="106" r="3.5" fill={item.ornamentColors[1]} />
            <circle cx="58" cy="102" r="3.4" fill={item.ornamentColors[0]} />
            <circle cx="78" cy="110" r="3.5" fill={item.ornamentColors[2]} />
          </svg>
        </div>

        <span className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/30 bg-[#061812]/80 px-2.5 py-0.5 text-[9.5px] font-medium tracking-wider uppercase text-[#D6AD43] backdrop-blur-md">
          <Sparkles className="h-2.5 w-2.5" />
          Preview
        </span>
      </div>

      <div className="border-t border-[#F7F3E9]/8 p-5">
        <h3 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
          {item.title}
        </h3>
        <p className="mt-1 text-xs text-[#F7F3E9]/60">{item.subtitle}</p>
      </div>
    </article>
  );
}

export default function TreeGallery() {
  const scrollRef = useRef(null);

  const handleScroll = (dir) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir * 310, behavior: 'smooth' });
  };

  return (
    <section
      id="explore"
      className="relative border-t border-[#D6AD43]/12 bg-[#061812] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="reveal-section flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.26em] uppercase text-[#D6AD43]">
              Community Inspiration
            </p>
            <h2 className="mt-3 font-editorial text-3xl font-semibold text-[#F7F3E9] sm:text-5xl">
              Discover Christmas Trees
            </h2>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#F7F3E9]/65 sm:text-base">
              Get inspired by beautiful trees created by our community.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleScroll(-1)}
              aria-label="Scroll gallery left"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D6AD43]/30 bg-[#0A221A] text-[#F7F3E9]/80 transition-colors hover:border-[#D6AD43] hover:text-[#D6AD43]"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => handleScroll(1)}
              aria-label="Scroll gallery right"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D6AD43]/30 bg-[#0A221A] text-[#F7F3E9]/80 transition-colors hover:border-[#D6AD43] hover:text-[#D6AD43]"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="ct-scroll mt-10 flex gap-6 overflow-x-auto pb-4"
        >
          {GALLERY_ITEMS.map((item) => (
            <IllustrativeTreeCard key={item.id} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}
