import { Mail, Sparkles, TreePine } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    title: 'Create Your Tree',
    description: 'Choose a tree and a magical theme.',
    Icon: TreePine,
  },
  {
    num: '02',
    title: 'Decorate Together',
    description: 'Add ornaments, lights and festive details.',
    Icon: Sparkles,
  },
  {
    num: '03',
    title: 'Share Wishes',
    description:
      'Invite friends and let them add their own ornaments and messages.',
    Icon: Mail,
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="relative border-t border-[#D6AD43]/12 bg-[#061812] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="reveal-section mx-auto max-w-2xl text-center">
          <p className="text-[10.5px] font-semibold tracking-[0.26em] uppercase text-[#D6AD43]">
            How It Works
          </p>
          <h2 className="mt-3 font-editorial text-3xl font-semibold text-[#F7F3E9] sm:text-5xl">
            Create, Decorate &amp; Share
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#F7F3E9]/65 sm:text-base">
            Build a beautiful Christmas tree together in just a few simple
            steps.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {STEPS.map(({ num, title, description, Icon }) => (
            <article
              key={num}
              className="reveal-card group rounded-2xl border border-[#D6AD43]/20 bg-[#0A221A]/90 p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#D6AD43]/45 hover:shadow-[0_16px_40px_rgba(0,0,0,0.35)]"
            >
              <div className="mb-6 flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D6AD43]/30 bg-[#061812] text-[#D6AD43] transition-transform duration-300 group-hover:scale-105">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs font-semibold tracking-widest text-[#D6AD43]/65">
                  {num}
                </span>
              </div>

              <h3 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
                {title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#F7F3E9]/65">
                {description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
