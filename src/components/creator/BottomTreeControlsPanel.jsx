import { ChevronDown, ChevronUp, TreePine } from 'lucide-react';
import ChooseTreeStep from './steps/ChooseTreeStep';

export default function BottomTreeControlsPanel({
  isCollapsed = false,
  onToggleCollapse,
  sharedTree = null,
}) {
  if (isCollapsed) {
    return (
      <div className="pointer-events-none hidden lg:flex absolute inset-x-0 bottom-3 z-30 justify-center px-5">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand tree customization panel"
          className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-[#D6AD43]/45 bg-[#051B14]/88 px-4 py-2 text-xs font-semibold text-[#F5D78E] shadow-[0_14px_36px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(245,215,142,0.18)] backdrop-blur-2xl transition-all hover:border-[#D6AD43]"
        >
          <TreePine className="h-3.5 w-3.5 text-[#D6AD43]" />
          <span>Choose Tree</span>
          <ChevronUp className="h-3.5 w-3.5 text-[#D6AD43]" />
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none hidden lg:flex absolute inset-x-0 bottom-2.5 z-30 justify-center px-4">
      <section
        aria-label="Tree customization controls"
        className="ct-emerald-glass-bottom pointer-events-auto w-full max-w-[min(740px,calc(100%-33rem))] rounded-2xl px-3.5 py-1.5"
      >
        <div className="mb-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#D6AD43]/20 text-[#D6AD43] ring-1 ring-[#D6AD43]/35">
              <TreePine className="h-2.5 w-2.5" />
            </span>
            <h2 className="font-editorial text-sm font-semibold tracking-wide text-[#F7F3E9]">
              Choose Tree
            </h2>
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Minimize tree customization panel"
            className="inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/30 bg-[#041410]/75 px-2.5 py-0.5 text-[10px] font-medium text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F]"
          >
            <ChevronDown className="h-3 w-3" />
            <span>Hide</span>
          </button>
        </div>

        <ChooseTreeStep
          sharedTree={sharedTree}
          hideStylePresets
          compact
        />
      </section>
    </div>
  );
}
