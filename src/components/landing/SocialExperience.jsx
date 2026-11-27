import { Box, Heart, Sparkles, Users } from 'lucide-react';

const FEATURES = [
  {
    title: '3D Customization',
    description: 'A realistic and interactive tree experience.',
    Icon: Box,
  },
  {
    title: 'Rich Decorations',
    description: 'Ornaments, lights, toppers and more.',
    Icon: Sparkles,
  },
  {
    title: 'Personal Wishes',
    description: 'Add meaningful messages to ornaments.',
    Icon: Heart,
  },
  {
    title: 'Friends & Family',
    description: 'Invite others to decorate together.',
    Icon: Users,
  },
];

export default function SocialExperience() {
  return (
    <section
      id="about"
      className="relative border-t border-[#D6AD43]/12 bg-[#04120E] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="reveal-section mx-auto max-w-2xl text-center">
          <p className="text-[10.5px] font-semibold tracking-[0.26em] uppercase text-[#D6AD43]">
            The Vision
          </p>
          <h2 className="mt-3 font-editorial text-3xl font-semibold text-[#F7F3E9] sm:text-5xl">
            More Than a Tree
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#F7F3E9]/65 sm:text-base">
            A collaborative space to create, decorate and collect heartfelt
            Christmas wishes from the people who matter most.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ title, description, Icon }) => (
            <div
              key={title}
              className="reveal-card rounded-2xl border border-[#F7F3E9]/8 bg-[#071C16]/75 p-6 transition-colors duration-200 hover:border-[#D6AD43]/35"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-[#D6AD43]/25 bg-[#0A241C] text-[#D6AD43]">
                <Icon className="h-4.5 w-4.5" />
              </div>
              <h3 className="text-base font-semibold text-[#F7F3E9]">
                {title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#F7F3E9]/60 sm:text-sm">
                {description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
