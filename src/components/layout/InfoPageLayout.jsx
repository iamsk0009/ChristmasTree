import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Sparkles } from 'lucide-react';
import TopNav from '../ui/TopNav';
import LandingFooter from '../landing/LandingFooter';
import { SITE_CONFIG } from '../../config/siteConfig';

export default function InfoPageLayout({
  title,
  seoTitle,
  description,
  eyebrow,
  eyebrowIcon: EyebrowIcon = Sparkles,
  subtitle,
  metaItems = [],
  noticeBanner = null,
  tocItems = [],
  children,
}) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [title]);

  useEffect(() => {
    const resolvedTitle = seoTitle || `${title} — ${SITE_CONFIG.productName}`;
    document.title = resolvedTitle;

    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }
  }, [title, seoTitle, description]);

  const hasSidebar = Array.isArray(tocItems) && tocItems.length > 0;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#04110D] text-[#F7F3E9]">
      {/* Subtle festive emerald & gold ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-[#0B291F]/65 blur-[130px]" />
        <div className="absolute top-32 right-0 h-72 w-72 rounded-full bg-[#D6AD43]/8 blur-[120px]" />
        <div className="absolute bottom-24 left-0 h-72 w-72 rounded-full bg-[#071C16]/80 blur-[120px]" />
      </div>

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex items-center gap-1.5 text-xs text-[#F7F3E9]/55"
        >
          <Link
            to="/"
            className="rounded transition-colors hover:text-[#D6AD43] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6AD43]/60"
          >
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[#D6AD43]/50" aria-hidden="true" />
          <span className="font-medium text-[#D6AD43]" aria-current="page">
            {title}
          </span>
        </nav>

        {/* Page Header */}
        <header className="auth-card-enter rounded-3xl border border-[#D6AD43]/20 bg-gradient-to-b from-[#0B291F]/80 via-[#071C16]/90 to-[#04110D]/95 p-6 shadow-[0_24px_70px_rgba(0,0,0,0.45)] sm:p-10">
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/30 bg-[#D6AD43]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6AD43]">
              {EyebrowIcon && <EyebrowIcon className="h-3.5 w-3.5" aria-hidden="true" />}
              {eyebrow}
            </span>
          )}

          <h1 className="mt-4 font-editorial text-4xl font-semibold tracking-tight text-[#F7F3E9] sm:text-5xl">
            {title}
          </h1>

          {subtitle && (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#F7F3E9]/75 sm:text-base">
              {subtitle}
            </p>
          )}

          {metaItems.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#D6AD43]/15 pt-4 text-xs text-[#F7F3E9]/65">
              {metaItems.map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span className="text-[#D6AD43]/85">{item.label}:</span>
                  <span className="font-medium text-[#F7F3E9]/90">{item.value}</span>
                </div>
              ))}
            </div>
          )}

          {noticeBanner && <div className="mt-5">{noticeBanner}</div>}
        </header>

        {/* Content & Optional TOC Sidebar */}
        <div
          className={`mt-8 ${
            hasSidebar
              ? 'grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start'
              : 'mt-8'
          }`}
        >
          {hasSidebar && (
            <aside
              aria-label="Table of contents"
              className="rounded-2xl border border-[#D6AD43]/20 bg-[#071C16]/85 p-5 lg:sticky lg:top-8"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D6AD43]">
                On This Page
              </p>
              <nav className="mt-3">
                <ul className="space-y-1.5">
                  {tocItems.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="block rounded-lg px-2.5 py-1.5 text-xs text-[#F7F3E9]/70 transition-colors hover:bg-[#0B291F] hover:text-[#D6AD43] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D6AD43]/60"
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>
          )}

          <div className="min-w-0 space-y-6">{children}</div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}
