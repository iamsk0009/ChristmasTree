import { lazy, Suspense } from 'react';
import { ArrowRight, Gift, Heart, Sparkles, TreePine } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import villageBg from '../../assets/backgrounds/christmas-village.png';

const LandingTreeExperience = lazy(() => import('./LandingTreeExperience'));

const HIGHLIGHTS = [
  { label: 'Create', Icon: TreePine },
  { label: 'Decorate', Icon: Sparkles },
  { label: 'Invite', Icon: Gift },
  { label: 'Share Wishes', Icon: Heart },
];

export default function HeroSection() {
  const navigate = useNavigate();

  const scrollToExplore = () => {
    const el = document.getElementById('explore');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="hero"
      className="relative flex min-h-screen w-full flex-col justify-center overflow-hidden bg-[#061522] pt-16 lg:flex-row lg:items-center"
    >
      {/* Replaceable scenic snowy village background */}
      <img
        src={villageBg}
        alt="Snowy Alpine Christmas village at night"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
        draggable={false}
      />

      {/* Readability overlays */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#04111c]/88 via-[#04111c]/45 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#061812] via-transparent to-[#04111c]/40" />

      {/* Right/center 3D tree layer — full hero height, positioned toward the right */}
      <div className="hero-animate relative z-10 order-2 w-full lg:order-none lg:absolute lg:inset-y-0 lg:-right-4 lg:top-16 lg:w-[58%] xl:w-[56%]">
        <Suspense
          fallback={
            <div className="flex h-[410px] w-full items-center justify-center sm:h-[480px] lg:h-full" />
          }
        >
          <LandingTreeExperience />
        </Suspense>
      </div>

      {/* Left-side editorial content */}
      <div className="relative z-20 order-1 mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 lg:order-none lg:pointer-events-none lg:py-20">
        <div className="hero-animate pointer-events-auto max-w-xl lg:w-[46%]">
          <p className="text-[11px] font-semibold tracking-[0.26em] uppercase text-[#D6AD43]">
            A Social Christmas Experience
          </p>

          <div className="my-4 flex items-center gap-2">
            <span className="h-px w-10 bg-gradient-to-r from-[#D6AD43] to-[#D6AD43]/20" />
            <span className="h-1.5 w-1.5 rotate-45 bg-[#D6AD43]" />
          </div>

          <h1 className="font-editorial text-4xl font-semibold leading-[1.04] tracking-tight text-[#F7F3E9] sm:text-5xl lg:text-6xl">
            Decorate Your Christmas Tree with Friends.
          </h1>

          <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#F7F3E9]/82 sm:text-base">
            Create a free Christmas tree, share one link, and let friends hang
            ornaments with wishes for you.
          </p>

          {/* Primary & Secondary CTAs */}
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => navigate('/select-tree')}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-7 py-3 text-xs font-semibold tracking-wide text-[#071C16] shadow-[0_8px_28px_rgba(214,173,67,0.38)] transition-all duration-200 hover:scale-[1.03] hover:brightness-105 sm:text-sm"
            >
              <span>Start Your Christmas Experience</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={scrollToExplore}
              className="inline-flex items-center gap-2 rounded-full border border-[#D6AD43]/40 bg-[#061812]/65 px-6 py-3 text-xs font-medium text-[#F7F3E9] backdrop-blur-md transition-all duration-200 hover:border-[#D6AD43] hover:bg-[#0B291F]/80 sm:text-sm"
            >
              Explore Trees
            </button>
          </div>

          {/* Four compact feature indicators */}
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-[#F7F3E9]/12 pt-5">
            {HIGHLIGHTS.map(({ label, Icon }) => (
              <div
                key={label}
                className="flex items-center gap-2 text-xs font-medium text-[#F7F3E9]/80"
              >
                <Icon className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
