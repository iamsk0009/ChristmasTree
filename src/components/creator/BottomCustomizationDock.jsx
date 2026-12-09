import { ChevronDown, ChevronUp } from 'lucide-react';
import { CREATOR_WORKFLOW_STEPS } from './CreatorStepBar';
import ChooseTreeStep from './steps/ChooseTreeStep';
import DecorateStep from './steps/DecorateStep';
import ThemeStep from './steps/ThemeStep';
import WishesStep from './steps/WishesStep';
import FinishStep from './steps/FinishStep';

export default function BottomCustomizationDock({
  activeStep = 1,
  activeCategory = null,
  onSelectCategory = null,
  isCollapsed = false,
  onToggleCollapse,
  sharedTree = null,
  selectedSharedDecorationId = null,
  onSelectSharedDecoration = null,
  onStartPaletteDrag = null,
  hasCurrentUserUsedSlot = false,
  isFinishingDecoration = false,
  onFinishDecoration,
  isSavingPersonal = false,
  onSavePersonal,
  onOpenShare,
  memberCount = 1,
  className = '',
}) {
  const currentStepMeta =
    CREATOR_WORKFLOW_STEPS.find((s) => s.id === activeStep) ||
    CREATOR_WORKFLOW_STEPS[0];

  if (isCollapsed) {
    return (
      <div className={`pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-3 ${className}`}>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expand customization panel"
          className="pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-[#D6AD43]/45 bg-[#051B14]/88 px-4 py-2 text-xs font-semibold text-[#F5D78E] shadow-[0_14px_36px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(245,215,142,0.18)] backdrop-blur-2xl transition-all hover:border-[#D6AD43]"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D6AD43] text-[10px] font-bold text-[#061812]">
            {currentStepMeta.id}
          </span>
          <span>{currentStepMeta.label}</span>
          <ChevronUp className="h-3.5 w-3.5 text-[#D6AD43]" />
        </button>
      </div>
    );
  }

  return (
    <div className={`${
      activeStep === 4
        ? 'pointer-events-none fixed inset-x-0 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-2 sm:px-5 lg:bottom-[calc(env(safe-area-inset-bottom)+22px)]'
        : 'pointer-events-none absolute inset-x-0 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-30 flex justify-center px-2 sm:bottom-3 sm:px-5'
    } ${className}`}>
      <section
        aria-label="Tree customization panel"
        className={`ct-emerald-glass-bottom ct-scroll pointer-events-auto max-h-[min(46dvh,380px)] w-full max-w-5xl overflow-y-auto rounded-2xl px-3 py-2 sm:rounded-2xl sm:px-4 sm:py-2 lg:max-h-none lg:overflow-visible ${
          activeStep === 4
            ? 'flex flex-col pb-0 shadow-[0_14px_45px_rgba(0,0,0,0.3),0_0_28px_rgba(214,173,67,0.1)] lg:w-[min(760px,calc(100%-33rem))] lg:max-w-none'
            : 'lg:max-w-[min(740px,calc(100%-33rem))]'
        }`}
      >
        {/* Compact Header & Collapse Toggle */}
        <div className={`${activeStep === 4 ? 'mb-1' : 'mb-1.5'} flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-1.5">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#D6AD43]/22 text-[9.5px] font-bold text-[#F5D78E] ring-1 ring-[#D6AD43]/35">
              {currentStepMeta.id}
            </span>
            <h2 className="font-editorial text-sm font-semibold tracking-wide text-[#F7F3E9] sm:text-base">
              {currentStepMeta.label}
            </h2>
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Minimize customization panel"
            className="inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/30 bg-[#041410]/75 px-2.5 py-0.5 text-[10px] font-medium text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F]"
          >
            <ChevronDown className="h-3 w-3" />
            <span>Hide</span>
          </button>
        </div>

        <div>
          {activeStep === 1 && <ChooseTreeStep sharedTree={sharedTree} />}
          {activeStep === 2 && <ThemeStep sharedTree={sharedTree} />}
          {activeStep === 3 && (
            <DecorateStep
              sharedTree={sharedTree}
              selectedSharedDecorationId={selectedSharedDecorationId}
              onSelectSharedDecoration={onSelectSharedDecoration}
              onStartPaletteDrag={onStartPaletteDrag}
              activeCategory={activeCategory}
              onSelectCategory={onSelectCategory}
            />
          )}
          {activeStep === 4 && (
            <WishesStep sharedTree={sharedTree} onOpenShare={onOpenShare} />
          )}
          {activeStep === 5 && (
            <FinishStep
              sharedTree={sharedTree}
              hasCurrentUserUsedSlot={hasCurrentUserUsedSlot}
              isFinishingDecoration={isFinishingDecoration}
              onFinishDecoration={onFinishDecoration}
              isSavingPersonal={isSavingPersonal}
              onSavePersonal={onSavePersonal}
              onOpenShare={onOpenShare}
              memberCount={memberCount}
            />
          )}
        </div>
      </section>
    </div>
  );
}
