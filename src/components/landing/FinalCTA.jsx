import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import villageBg from '../../assets/backgrounds/christmas-village.webp';

export default function FinalCTA() {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden border-t border-[#D6AD43]/15 py-24 sm:py-32">
      <img
        src={villageBg}
        alt="Snowy Alpine mountain village"
        loading="lazy"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-bottom"
        draggable={false}
      />
      <div className="pointer-events-none absolute inset-0 bg-[#05121d]/75 backdrop-blur-[2px]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#04110D] via-transparent to-[#061812]" />

      <div className="reveal-section relative z-10 mx-auto max-w-3xl px-5 text-center sm:px-8">
        <p className="text-[10.5px] font-semibold tracking-[0.26em] uppercase text-[#D6AD43]">
          Ready to Begin
        </p>
        <h2 className="mt-3 font-editorial text-4xl font-semibold text-[#F7F3E9] sm:text-5xl">
          Start Your Christmas Experience
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#F7F3E9]/75 sm:text-base">
          Create your own Christmas tree, invite friends, and turn it into a
          shared holiday memory.
        </p>

        <button
          type="button"
          onClick={() => navigate('/select-tree')}
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-9 py-3.5 text-xs font-semibold tracking-wide text-[#071C16] shadow-[0_8px_28px_rgba(214,173,67,0.4)] transition-all duration-200 hover:scale-[1.03] hover:brightness-105 sm:text-sm"
        >
          <span>Create My Tree</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
