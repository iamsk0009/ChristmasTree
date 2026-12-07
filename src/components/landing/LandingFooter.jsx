import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Globe, Instagram, Mail, TreePine } from 'lucide-react';
import { SITE_CONFIG } from '../../config/siteConfig';

const FOOTER_PAGE_LINKS = [
  { label: 'Help', to: '/help' },
  { label: 'Terms', to: '/terms' },
  { label: 'Privacy', to: '/privacy' },
  { label: 'Contact', to: '/contact' },
];

export default function LandingFooter() {
  const location = useLocation();
  const navigate = useNavigate();

  const scrollTo = (id) => {
    if (location.pathname !== '/') {
      navigate('/');
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <footer className="border-t border-[#D6AD43]/15 bg-[#04110D] py-12 text-[#F7F3E9]/70">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-5 sm:px-8 md:flex-row md:items-center">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D6AD43]/30 bg-[#0B291F]">
            <TreePine className="h-4 w-4 text-[#D6AD43]" />
          </div>
          <span className="font-editorial text-lg font-semibold text-[#F7F3E9]">
            {SITE_CONFIG.brandName}
          </span>
        </Link>

        {/* Navigation & Info Links */}
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs"
        >
          <button
            type="button"
            onClick={() => scrollTo('hero')}
            className="transition-colors hover:text-[#D6AD43]"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => scrollTo('explore')}
            className="transition-colors hover:text-[#D6AD43]"
          >
            Explore
          </button>
          <button
            type="button"
            onClick={() => scrollTo('about')}
            className="transition-colors hover:text-[#D6AD43]"
          >
            About
          </button>
          {FOOTER_PAGE_LINKS.map((item) => {
            const isActive = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`transition-colors hover:text-[#D6AD43] ${
                  isActive ? 'font-medium text-[#D6AD43]' : 'text-[#F7F3E9]/70'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Social Icon Links */}
        <div className="flex items-center gap-2.5">
          {/* Website */}
          <a
            href={SITE_CONFIG.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Website"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#071C16] text-[#F7F3E9]/50 transition-colors hover:text-[#D6AD43]"
          >
            <Globe className="h-3.5 w-3.5" />
          </a>

          {/* Instagram */}
          <a
            href={SITE_CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#071C16] text-[#F7F3E9]/50 transition-colors hover:text-[#D6AD43]"
          >
            <Instagram className="h-3.5 w-3.5" />
          </a>

          {/* Email */}
          <a
            href={`mailto:${SITE_CONFIG.supportEmail}`}
            aria-label="Email"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/10 bg-[#071C16] text-[#F7F3E9]/50 transition-colors hover:text-[#D6AD43]"
          >
            <Mail className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <div className="mx-auto mt-8 max-w-7xl border-t border-[#F7F3E9]/8 px-5 pt-6 text-center text-[11px] text-[#F7F3E9]/40 sm:px-8 md:text-left">
        © {new Date().getFullYear()} {SITE_CONFIG.brandName}. All rights reserved.
      </div>
    </footer>
  );
}
