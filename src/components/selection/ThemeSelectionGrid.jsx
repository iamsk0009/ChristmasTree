import { Check } from 'lucide-react';
import { THEME_OPTIONS } from '../../data/selectionCatalog';

export default function ThemeSelectionGrid({ selectedThemeId, onSelectTheme }) {
  return (
    <section aria-labelledby="theme-grid-heading" className="reveal-block">
      <h2
        id="theme-grid-heading"
        className="mb-2.5 text-center font-editorial text-2xl font-semibold tracking-wide text-[#F7F3E9] sm:text-[26px]"
      >
        Choose a Theme
      </h2>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        {THEME_OPTIONS.map((theme) => {
          const active = selectedThemeId === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme)}
              aria-pressed={active}
              className={`
                group relative overflow-hidden rounded-xl border bg-[#051816] text-center
                transition-all duration-250
                ${
                  active
                    ? 'scale-[1.02] border-[#D6AD43] shadow-[0_0_20px_rgba(214,173,67,0.35)] ring-1 ring-[#D6AD43]/50'
                    : 'border-[#F7F3E9]/14 opacity-85 hover:border-[#D6AD43]/45 hover:opacity-100'
                }
              `}
            >
              <div className="relative h-28 w-full overflow-hidden sm:h-32">
                <img
                  src={theme.previewImage}
                  alt={theme.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#041412]/95 via-[#041412]/55 to-transparent" />

                {active && (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#D6AD43] text-[#071C16] shadow">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </span>
                )}

                <span
                  className={`absolute inset-x-1.5 bottom-2 text-xs font-medium tracking-wide ${
                    active ? 'text-[#F7F3E9]' : 'text-[#F7F3E9]/85'
                  }`}
                >
                  {theme.name}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
