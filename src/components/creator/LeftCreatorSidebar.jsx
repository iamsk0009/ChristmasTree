import {
  ArrowLeft,
  Eye,
  Globe,
  Lock,
  Redo2,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
  Undo2,
  Users,
} from 'lucide-react';
import { CREATOR_WORKFLOW_STEPS } from './CreatorStepBar';

export default function LeftCreatorSidebar({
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
  onFrontCamera,
  onResetCamera,
  studioInspection = false,
  onToggleStudioInspection,
}) {
  const isPublic = sharedTree?.visibility === 'public';

  return (
    <aside
      aria-label="Creator workflow controls"
      className="ct-emerald-glass pointer-events-auto flex w-[236px] flex-col gap-3 rounded-2xl p-3.5"
    >
      {/* Back & Mode Title */}
      <div className="flex items-center justify-between gap-2 border-b border-[#C9A64B]/20 pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#C9A64B]/35 bg-[#031A14]/75 text-[#E7C35B] transition-colors hover:border-[#E7C35B] hover:bg-[#0B291F]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="truncate font-editorial text-sm font-semibold tracking-wide text-[#F7F3E9]">
            {sharedTree ? 'Shared Tree' : 'Tree Studio'}
          </span>
        </div>
      </div>

      {/* 5 Workflow Steps */}
      <nav aria-label="Creation steps" className="flex flex-col gap-2">
        {CREATOR_WORKFLOW_STEPS.map(({ id, label, Icon }) => {
          const active = activeStep === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectStep?.(id)}
              aria-current={active ? 'step' : undefined}
              className={`group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-all duration-200 ${
                active
                  ? 'bg-gradient-to-r from-[#E7C35B] via-[#D6AD43] to-[#C9A64B] font-semibold text-[#031A14] shadow-[0_6px_18px_rgba(201,166,75,0.28)]'
                  : 'border border-white/[0.06] bg-white/[0.04] text-[#E2ECE8] hover:border-[#C9A64B]/35 hover:bg-white/[0.09] hover:text-[#F7F3E9]'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  active
                    ? 'bg-[#031A14]/15 text-[#031A14]'
                    : 'bg-white/10 text-[#E7C35B]'
                }`}
              >
                {id}
              </span>
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  active
                    ? 'text-[#031A14]'
                    : 'text-[#C9A64B] group-hover:text-[#E7C35B]'
                }`}
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Actions: Undo/Redo, Save, Share (or Members/Privacy in Shared Mode) */}
      <div className="space-y-2 border-t border-[#C9A64B]/20 pt-2.5">
        {!sharedTree ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Undo"
              aria-label="Undo"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C9A64B]/30 bg-[#031A14]/75 py-2 text-[11px] font-medium text-[#E2ECE8] transition-colors hover:border-[#E7C35B]/60 hover:text-[#F7F3E9] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5 text-[#C9A64B]" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="Redo"
              aria-label="Redo"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C9A64B]/30 bg-[#031A14]/75 py-2 text-[11px] font-medium text-[#E2ECE8] transition-colors hover:border-[#E7C35B]/60 hover:text-[#F7F3E9] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5 text-[#C9A64B]" />
              <span>Redo</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMobileMembers}
              aria-label={`Group members (${memberCount})`}
              aria-expanded={isMobileMembersOpen}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C9A64B]/35 bg-[#031A14]/75 py-2 text-[11px] font-medium text-[#E7C35B] transition-colors hover:border-[#E7C35B]"
            >
              <Users className="h-3.5 w-3.5 text-[#C9A64B]" />
              <span>{memberCount}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMobilePrivacy}
              aria-label={isPublic ? 'Public shared tree' : 'Private shared tree'}
              aria-expanded={isMobilePrivacyOpen}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C9A64B]/35 bg-[#031A14]/75 py-2 text-[11px] font-medium text-[#E7C35B] transition-colors hover:border-[#E7C35B]"
            >
              {isPublic ? (
                <>
                  <Globe className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Public</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 text-[#C9A64B]" />
                  <span>Private</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="space-y-2">
          {!sharedTree && (
            <button
              type="button"
              disabled={isSavingPersonal}
              onClick={onSavePersonal}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#C9A64B]/42 bg-[#031A14]/80 py-2.5 text-xs font-semibold text-[#E7C35B] transition-colors hover:border-[#E7C35B] hover:bg-[#0A2F24] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5 text-[#C9A64B]" />
              <span>{isSavingPersonal ? 'Saving...' : 'Save Tree'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShare}
            aria-label="Share Christmas tree"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E7C35B] via-[#D6AD43] to-[#C9A64B] py-2.5 text-xs font-semibold text-[#031A14] shadow-md transition-all hover:brightness-105"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share Tree</span>
          </button>
        </div>
      </div>

      {/* Integrated Camera Controls */}
      <div className="grid grid-cols-3 gap-1 border-t border-[#C9A64B]/20 pt-2.5">
        <button
          type="button"
          onClick={onFrontCamera}
          title="Front view"
          aria-label="Front view"
          className="flex flex-col items-center gap-0.5 rounded-xl border border-transparent bg-[#031A14]/55 py-1.5 text-[10px] font-medium text-[#E2ECE8] transition-colors hover:border-[#C9A64B]/30 hover:bg-[#0A2F24]/85 hover:text-[#E7C35B]"
        >
          <Eye className="h-3.5 w-3.5 text-[#C9A64B]" />
          <span>Front</span>
        </button>
        <button
          type="button"
          onClick={onResetCamera}
          title="Reset view"
          aria-label="Reset view"
          className="flex flex-col items-center gap-0.5 rounded-xl border border-transparent bg-[#031A14]/55 py-1.5 text-[10px] font-medium text-[#E2ECE8] transition-colors hover:border-[#C9A64B]/30 hover:bg-[#0A2F24]/85 hover:text-[#E7C35B]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#C9A64B]" />
          <span>Reset</span>
        </button>
        <button
          type="button"
          onClick={onToggleStudioInspection}
          title="Toggle Studio / Village backdrop"
          aria-label="Toggle Studio or Village backdrop"
          className={`flex flex-col items-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-medium transition-colors ${
            studioInspection
              ? 'border-[#C9A64B]/50 bg-[#C9A64B]/20 text-[#E7C35B]'
              : 'border-transparent bg-[#031A14]/55 text-[#E2ECE8] hover:border-[#C9A64B]/30 hover:bg-[#0A2F24]/85 hover:text-[#E7C35B]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#C9A64B]" />
          <span>{studioInspection ? 'Studio' : 'Village'}</span>
        </button>
      </div>
    </aside>
  );
}
