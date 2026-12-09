import {
  ArrowLeft,
  Check,
  Globe,
  Heart,
  Lock,
  Palette,
  Redo2,
  Save,
  Share2,
  Sparkles,
  TreePine,
  Undo2,
  Users,
} from 'lucide-react';

export const CREATOR_WORKFLOW_STEPS = [
  { id: 1, key: 'choose-tree', label: 'Choose Tree', shortLabel: 'Tree', Icon: TreePine },
  { id: 2, key: 'theme', label: 'Theme', shortLabel: 'Theme', Icon: Palette },
  { id: 3, key: 'decorate', label: 'Decorate', shortLabel: 'Decorate', Icon: Sparkles },
  { id: 4, key: 'wishes', label: 'Wishes', shortLabel: 'Wishes', Icon: Heart },
  { id: 5, key: 'finish', label: 'Finish', shortLabel: 'Finish', Icon: Check },
];

export default function CreatorStepBar({
  activeStep = 1,
  onSelectStep,
  sharedTree = null,
  onBack,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  isSavingPersonal = false,
  onSavePersonal,
  onOpenShare,
  memberCount = 1,
  isMobileMembersOpen = false,
  onToggleMobileMembers,
  isMobilePrivacyOpen = false,
  onToggleMobilePrivacy,
}) {
  const isPublic = sharedTree?.visibility === 'public';

  return (
    <div className="lg:hidden relative z-30 border-b border-[#C9A64B]/22 bg-[#031A14]/86 px-2.5 py-2 backdrop-blur-xl sm:px-5">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4">
        {/* Left: Back */}
        <div className="flex shrink-0 items-center gap-1.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6AD43]/35 bg-[#061812]/80 text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Center: Connected 5-Step Gold & Emerald Stepper */}
        <nav
          aria-label="Creation steps"
          className="ct-scroll flex min-w-0 flex-1 items-center justify-start overflow-x-auto py-0.5 sm:justify-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {CREATOR_WORKFLOW_STEPS.map(({ id, label, shortLabel, Icon }, index) => {
            const active = activeStep === id;
            return (
              <div key={id} className="flex shrink-0 items-center">
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className="mx-1 hidden h-px w-3 bg-[#D6AD43]/35 sm:block md:w-5"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSelectStep?.(id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-medium transition-all sm:px-3.5 ${
                    active
                      ? 'bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] font-semibold text-[#061812] shadow-[0_4px_16px_rgba(214,173,67,0.35)]'
                      : 'border border-[#D6AD43]/22 bg-[#061C15]/80 text-[#C7D6CF] hover:border-[#D6AD43]/50 hover:text-[#F7F3E9]'
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[9.5px] font-bold ${
                      active
                        ? 'bg-[#061812]/15 text-[#061812]'
                        : 'bg-white/10 text-[#9EB5AC]'
                    }`}
                  >
                    {id}
                  </span>
                  <Icon
                    className={`hidden md:block h-3.5 w-3.5 ${
                      active ? 'text-[#061812]' : 'text-[#D6AD43]'
                    }`}
                  />
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{label}</span>
                </button>
              </div>
            );
          })}
        </nav>

        {/* Right: Undo/Redo + Save + Share */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!sharedTree && (
            <div className="hidden md:flex items-center gap-1 mr-0.5">
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title="Undo"
                aria-label="Undo"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6AD43]/28 bg-[#061812]/80 text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/60 disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title="Redo"
                aria-label="Redo"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6AD43]/28 bg-[#061812]/80 text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/60 disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {sharedTree ? (
            <>
              <button
                type="button"
                onClick={onToggleMobileMembers}
                aria-label={`Group members (${memberCount})`}
                aria-expanded={isMobileMembersOpen}
                className="flex h-8 items-center gap-1 rounded-full border border-[#D6AD43]/40 bg-[#061812]/85 px-2.5 text-[11px] font-medium text-[#F5D78E] transition-colors hover:border-[#D6AD43]"
              >
                <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>{memberCount}</span>
              </button>
              <button
                type="button"
                onClick={onToggleMobilePrivacy}
                aria-label={isPublic ? 'Public shared tree' : 'Private shared tree'}
                aria-expanded={isMobilePrivacyOpen}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D6AD43]/40 bg-[#061812]/85 text-[#D6AD43] transition-colors hover:border-[#D6AD43]"
              >
                {isPublic ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isSavingPersonal}
              onClick={onSavePersonal}
              className="flex h-8 items-center gap-1.5 rounded-full border border-[#D6AD43]/45 bg-[#0B291F]/90 px-3 text-[11px] font-semibold text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#113A2C] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5 text-[#D6AD43]" />
              <span className="hidden sm:inline">
                {isSavingPersonal ? 'Saving...' : 'Save'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShare}
            aria-label="Share Christmas tree"
            className="flex h-8 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] px-3.5 text-[11px] font-semibold text-[#061812] shadow-md transition-all hover:brightness-105"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </div>
    </div>
  );
}
