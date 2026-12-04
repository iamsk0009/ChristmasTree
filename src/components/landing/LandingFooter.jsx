import { Globe, Instagram, Mail, Share2, TreePine } from 'lucide-react';

export default function LandingFooter() {
  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <footer className="border-t border-[#D6AD43]/15 bg-[#04110D] py-12 text-[#F7F3E9]/70">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-5 sm:px-8 md:flex-row md:items-center">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D6AD43]/30 bg-[#0B291F]">
            <TreePine className="h-4 w-4 text-[#D6AD43]" />
          </div>
          <span className="font-editorial text-lg font-semibold text-[#F7F3E9]">
            ChristmasTree
          </span>
        </div>

        {/* Navigation & Info Links */}
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs"
        >
          <button
            type="button"
            onClick={() => scrollTo('hero')}
            className="hover:text-[#D6AD43]"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => scrollTo('explore')}
            className="hover:text-[#D6AD43]"
          >
            Explore
          </button>
          <button
            type="button"
            onClick={() => scrollTo('about')}
            className="hover:text-[#D6AD43]"
          >
            About
          </button>
          <span className="text-[#F7F3E9]/45">Help</span>
          <span className="text-[#F7F3E9]/45">Terms</span>
          <span className="text-[#F7F3E9]/45">Privacy</span>
          <span className="text-[#F7F3E9]/45">Contact</span>
        </nav>

        {/* Social Icon Links */}
<div className="flex items-center gap-2.5">

  {/* Website */}
  <a
    href="https://www.equanimoustech.com/"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Website"
    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#071C16] text-[#F7F3E9]/50 hover:text-[#D6AD43]"
  >
    <Globe className="h-3.5 w-3.5" />
  </a>

  {/* Instagram */}
  <a
    href="https://www.instagram.com/equanimous.tech"
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Instagram"
    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#071C16] text-[#F7F3E9]/50 hover:text-[#D6AD43]"
  >
    <Instagram className="h-3.5 w-3.5" />
  </a>

  {/* Email */}
  <a
    href="mailto:contact@equanimoustech.com"
    aria-label="Email"
    className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#071C16] text-[#F7F3E9]/50 hover:text-[#D6AD43]"
  >
    <Mail className="h-3.5 w-3.5" />
  </a>

</div>
      </div>

      <div className="mx-auto mt-8 max-w-7xl border-t border-[#F7F3E9]/8 px-5 pt-6 text-center text-[11px] text-[#F7F3E9]/40 sm:px-8 md:text-left">
        © {new Date().getFullYear()} ChristmasTree. All rights reserved.
      </div>
    </footer>
  );
}
