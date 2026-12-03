import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, TreePine, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Home', target: 'hero' },
  { label: 'Explore', to: '/explore' },
  { label: 'About', target: 'about' },
];

export default function LandingNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrollToSection = (id) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[#D6AD43]/15 bg-[#061812]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={() => scrollToSection('hero')}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D6AD43]/35 bg-[#0B291F]">
            <TreePine className="h-4.5 w-4.5 text-[#D6AD43]" />
          </div>
          <span className="font-editorial text-xl font-semibold tracking-wide text-[#F7F3E9]">
            ChristmasTree
          </span>
        </button>

        {/* Center: Desktop Nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8"
        >
          {NAV_LINKS.map((item) =>
            item.to ? (
              <Link
                key={item.label}
                to={item.to}
                className="text-xs font-medium tracking-[0.12em] uppercase text-[#F7F3E9]/75 transition-colors duration-200 hover:text-[#D6AD43]"
              >
                {item.label}
              </Link>
            ) : (
              <button
                key={item.target}
                type="button"
                onClick={() => scrollToSection(item.target)}
                className="text-xs font-medium tracking-[0.12em] uppercase text-[#F7F3E9]/75 transition-colors duration-200 hover:text-[#D6AD43]"
              >
                {item.label}
              </button>
            )
          )}
          <Link
            to="/my-trees"
            className="text-xs font-medium tracking-[0.12em] uppercase text-[#D6AD43]/90 transition-colors duration-200 hover:text-[#D6AD43]"
          >
            My Trees
          </Link>
        </nav>

        {/* Right: Auth Entry Points */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            to="/login"
            className="rounded-full px-4 py-1.5 text-xs font-medium text-[#F7F3E9]/80 transition-colors hover:text-[#D6AD43]"
          >
            Log In
          </Link>
          <Link
            to="/signup"
            className="rounded-full border border-[#D6AD43]/45 bg-[#D6AD43]/12 px-4 py-1.5 text-xs font-semibold text-[#D6AD43] transition-all hover:border-[#D6AD43] hover:bg-[#D6AD43]/20"
          >
            Sign Up
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D6AD43]/25 text-[#F7F3E9] md:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#D6AD43]/15 bg-[#061812]/95 px-5 py-4 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-3">
            {NAV_LINKS.map((item) =>
              item.to ? (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="py-1.5 text-left text-xs font-medium tracking-[0.12em] uppercase text-[#F7F3E9]/80 hover:text-[#D6AD43]"
                >
                  {item.label}
                </Link>
              ) : (
                <button
                  key={item.target}
                  type="button"
                  onClick={() => scrollToSection(item.target)}
                  className="py-1.5 text-left text-xs font-medium tracking-[0.12em] uppercase text-[#F7F3E9]/80 hover:text-[#D6AD43]"
                >
                  {item.label}
                </button>
              )
            )}
            <Link
              to="/my-trees"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-left text-xs font-medium tracking-[0.12em] uppercase text-[#D6AD43]"
            >
              My Trees
            </Link>
            <div className="mt-2 flex items-center gap-3 border-t border-[#F7F3E9]/10 pt-3">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-full border border-[#F7F3E9]/15 py-2 text-center text-xs font-medium text-[#F7F3E9]/80 transition-colors hover:border-[#D6AD43]/40 hover:text-[#D6AD43]"
              >
                Log In
              </Link>
              <Link
                to="/signup"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-full border border-[#D6AD43]/50 bg-[#D6AD43]/15 py-2 text-center text-xs font-semibold text-[#D6AD43] transition-colors hover:bg-[#D6AD43]/25"
              >
                Sign Up
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
