import { useRef, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gift,
  Heart,
  Loader2,
  Lock,
  Moon,
  Ribbon,
  Snowflake,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  selectLightsConfig,
  selectOrnamentItems,
} from '../../../features/ornaments/ornamentSlice';
import {
  removeTopper,
  resetTopperColor,
  selectTopperState,
  setTopperColor,
  setTopperGlow,
  setTopperRotation,
  setTopperScale,
  setTopperType,
} from '../../../features/topper/topperSlice';
import {
  addGroupContribution,
  removeCloudSharedContribution,
  removeOwnContribution,
  submitCloudSharedContribution,
  updateCloudSharedContribution,
  updateOwnContribution,
} from '../../../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../../../data/mockSharedTreesData';
import { useSliderHistory } from '../../../hooks/useSliderHistory';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  getParticipantContribution,
  isSingletonActiveOnTree,
  ONE_TYPE_AT_A_TIME_MESSAGE,
} from '../../../utils/contributionRules';
import { TOPPER_OPTIONS } from '../../../data/decorationCatalog';

const TOPPER_ICONS = {
  'golden-star': Star,
  'silver-star': Star,
  snowflake: Snowflake,
  angel: Sparkles,
  'golden-bow': Ribbon,
  'red-velvet-bow': Ribbon,
  'santa-hat': Gift,
  heart: Heart,
  'royal-crown': Crown,
  'golden-bell': Bell,
  'golden-moon': Moon,
  reindeer: Sparkles,
  none: Star,
};

function getPercent(value, min, max) {
  const clamped = Math.min(max, Math.max(min, Number(value) || 0));
  return (((clamped - min) / (max - min)) * 100).toFixed(2);
}

export default function TopperPanel({
  onCollapse,
  sharedTree = null,
  compact = false,
}) {
  const carouselRef = useRef(null);
  const scrollCarouselBy = (deltaX) => {
    carouselRef.current?.scrollBy({ left: deltaX, behavior: 'smooth' });
  };
  const dispatch = useAppDispatch();
  const reduxTopper = useAppSelector(selectTopperState);
  const personalItems = useAppSelector(selectOrnamentItems);
  const personalLights = useAppSelector(selectLightsConfig);
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;
  const currentUserName = authUser?.name || SIMULATED_CURRENT_USER.name;
  const useCloudShared = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      authUser?.id &&
      authUser?.emailVerified &&
      !authUser?.isPreviewSession
  );

  const isSharedMode = Boolean(sharedTree);
  const sharedTopper = sharedTree?.topper || {};
  const sliderHistory = useSliderHistory(isSharedMode);
  const participantState = isSharedMode
    ? getParticipantContribution(sharedTree, currentUserId)
    : { hasUsedSlot: false, contribution: null, activeDecoration: null };
  const isTopperTaken = isSharedMode && isSingletonActiveOnTree(sharedTree, 'topper');
  const isMyTopperContribution =
    isSharedMode &&
    !participantState.isCompleted &&
    ((participantState.contribution?.status === 'active' &&
      participantState.contribution?.catalogId === 'topper') ||
      (sharedTopper.contributorId === currentUserId &&
        sharedTopper.type &&
        sharedTopper.type !== 'none'));
  const topperTypeCheck = isSharedMode
    ? canParticipantSelectCatalogType({
        tree: sharedTree,
        contributorId: currentUserId,
        catalogId: 'topper',
      })
    : canPersonalSelectCatalogType({
        items: personalItems,
        lights: personalLights,
        topper: reduxTopper,
        catalogId: 'topper',
      });
  const canContributeTopper =
    isSharedMode &&
    !participantState.hasUsedSlot &&
    !isTopperTaken &&
    topperTypeCheck.allowed;
  const canInteract = isSharedMode
    ? canContributeTopper || isMyTopperContribution
    : topperTypeCheck.allowed || (reduxTopper.type && reduxTopper.type !== 'none');
  const isOwner = canInteract;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingType, setSubmittingType] = useState(null);
  const [submitError, setSubmitError] = useState('');

  const [draftTopper, setDraftTopper] = useState({
    type: sharedTopper.type && sharedTopper.type !== 'none' ? sharedTopper.type : 'none',
    color: sharedTopper.color || '#FACC15',
    scale: sharedTopper.scale ?? 1,
    rotationY: sharedTopper.rotationY ?? 0,
    glowIntensity: sharedTopper.glowIntensity ?? 1.2,
  });

  const activeType = isSharedMode
    ? submittingType || sharedTopper.type || 'none'
    : reduxTopper.type;
  const defaultColor =
    TOPPER_OPTIONS.find((opt) => opt.id === activeType)?.defaultColor || '#F2C94C';

  const topper = isSharedMode
    ? canContributeTopper
      ? draftTopper
      : {
          type: activeType,
          color: sharedTopper.color || defaultColor,
          scale: sharedTopper.scale ?? 1,
          rotationY: sharedTopper.rotationY ?? 0,
          glowIntensity: sharedTopper.glowIntensity ?? 1.2,
        }
    : reduxTopper;

  const updateSharedTopper = (patch) => {
    if (!isSharedMode) return;
    if (canContributeTopper) {
      setDraftTopper((prev) => ({ ...prev, ...patch }));
      return;
    }
    if (!isMyTopperContribution) return;
    if (patch.type === 'none') {
      handleRemoveTopperContribution();
      return;
    }
    const nextTopper = { ...topper, ...patch };
    const decorationId =
      sharedTopper.decorationId ||
      participantState.activeDecoration?.decorationId ||
      participantState.contribution?.ornamentId;
    if (useCloudShared) {
      dispatch(
        updateCloudSharedContribution({
          treeId: sharedTree.id,
          decorationId,
          contributorId: currentUserId,
          updates: { topperConfig: nextTopper },
        })
      );
    } else {
      dispatch(
        updateOwnContribution({
          sharedTreeId: sharedTree.sharedTreeId,
          decorationId,
          contributorId: currentUserId,
          updates: { topperConfig: nextTopper },
        })
      );
    }
  };

  const handleContributeTopper = async (option = null) => {
    if (!canContributeTopper || isSubmitting) return;
    setSubmitError('');
    const chosenType =
      option?.id ||
      option?.type ||
      (draftTopper.type && draftTopper.type !== 'none'
        ? draftTopper.type
        : 'golden-star');
    const chosenColor =
      option?.defaultColor ||
      option?.color ||
      TOPPER_OPTIONS.find((opt) => opt.id === chosenType)?.defaultColor ||
      draftTopper.color ||
      '#F2C94C';
    const topperConfig = {
      ...draftTopper,
      type: chosenType,
      color: chosenColor,
    };
    const optionName =
      option?.name ||
      TOPPER_OPTIONS.find((opt) => opt.id === chosenType)?.name ||
      'Tree Topper';
    setDraftTopper(topperConfig);
    if (useCloudShared) {
      setIsSubmitting(true);
      setSubmittingType(chosenType);
      try {
        await dispatch(
          submitCloudSharedContribution({
            treeId: sharedTree.id,
            decoration: {
              catalogId: 'topper',
              decorationType: 'topper',
              name: optionName,
              color: topperConfig.color,
              contributorId: currentUserId,
              contributorName: currentUserName,
              topperConfig,
            },
          })
        ).unwrap();
      } catch (err) {
        setSubmitError(
          typeof err === 'string'
            ? err
            : err?.message || 'Could not add topper to this shared tree.'
        );
      } finally {
        setIsSubmitting(false);
        setSubmittingType(null);
      }
    } else {
      dispatch(
        addGroupContribution({
          sharedTreeId: sharedTree.sharedTreeId,
          decoration: {
            decorationId: `topper-${Date.now()}`,
            contributorId: currentUserId,
            contributorName: currentUserName,
            catalogId: 'topper',
            decorationType: 'topper',
            name: optionName,
            color: topperConfig.color,
            topperConfig,
          },
        })
      );
    }
  };

  const handleRemoveTopperContribution = async () => {
    if (!isMyTopperContribution || isSubmitting) return;
    setSubmitError('');
    const decorationId =
      sharedTopper.decorationId ||
      participantState.activeDecoration?.decorationId ||
      participantState.contribution?.ornamentId;
    if (useCloudShared) {
      setIsSubmitting(true);
      try {
        await dispatch(
          removeCloudSharedContribution({
            treeId: sharedTree.id,
            decorationId,
            contributorId: currentUserId,
          })
        ).unwrap();
      } catch (err) {
        setSubmitError(
          typeof err === 'string'
            ? err
            : err?.message || 'Could not remove topper from this shared tree.'
        );
      } finally {
        setIsSubmitting(false);
      }
    } else {
      dispatch(
        removeOwnContribution({
          sharedTreeId: sharedTree.sharedTreeId,
          decorationId,
          contributorId: currentUserId,
        })
      );
    }
  };

  const topperOptions = TOPPER_OPTIONS.filter((opt) => opt.id !== 'none');
  const isPlacedOnTree = Boolean(
    isSharedMode
      ? isTopperTaken
      : reduxTopper.type && reduxTopper.type !== 'none'
  );
  const canDeletePlaced = isSharedMode ? isMyTopperContribution : isPlacedOnTree;
  const placedSlot = isPlacedOnTree ? 1 : 0;

  return (
    <div className="space-y-1">
      {!compact && onCollapse && (
        <div className="flex items-center justify-between border-b border-[#F7F3E9]/8 pb-2">
          <div>
            <h2 className="font-editorial text-base font-semibold text-[#F7F3E9]">
              Tree Topper
            </h2>
            <p className="text-[10px] text-[#8BA399]">
              Crown your tree with a glowing topper.
            </p>
          </div>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse panel"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {!isSharedMode &&
        !topperTypeCheck.allowed &&
        (!reduxTopper.type || reduxTopper.type === 'none') && (
          <div
            role="alert"
            className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[10.5px] font-medium text-amber-200"
          >
            {ONE_TYPE_AT_A_TIME_MESSAGE}
          </div>
        )}

      {isSharedMode && !canContributeTopper && !isMyTopperContribution && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#D6AD43]/35 bg-[#D6AD43]/10 px-2.5 py-1 text-[10.5px] text-[#F5D78E]">
          <Lock className="h-3 w-3 shrink-0 text-[#D6AD43]" />
          <span className="truncate">
            {participantState.isCompleted
              ? 'Your decoration is completed and locked for this shared tree.'
              : !participantState.hasUsedSlot && !topperTypeCheck.allowed
                ? ONE_TYPE_AT_A_TIME_MESSAGE
                : participantState.hasUsedSlot
                  ? 'Contribution slot already used on this shared tree.'
                  : 'A topper has already been added to this shared tree (1/1).'}
          </span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-medium text-rose-200"
        >
          {submitError}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => scrollCarouselBy(-240)}
          aria-label="Scroll toppers left"
          className={`hidden sm:flex shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/30 bg-[#041410]/80 text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F] ${
            compact ? 'h-7 w-7' : 'h-8 w-8'
          }`}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <div
          ref={carouselRef}
          className={`ct-scroll flex flex-1 items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            compact ? 'gap-1.5 py-0.5' : 'gap-2 pb-0.5 pt-0.5'
          }`}
        >
          {topperOptions.map((opt) => {
            const active = topper.type === opt.id;
            const isCardSubmitting = isSubmitting && submittingType === opt.id;
            const showDeleteInsideCard =
              active && isPlacedOnTree && canDeletePlaced && !isSubmitting;
            const disabled = !isOwner || isSubmitting;
            const Icon = TOPPER_ICONS[opt.id] || Star;

            const selectTopper = () => {
              if (disabled) return;
              if (isSharedMode) {
                if (canContributeTopper) {
                  handleContributeTopper(opt);
                } else if (isMyTopperContribution) {
                  updateSharedTopper({
                    type: opt.id,
                    color: opt.defaultColor || '#F2C94C',
                  });
                }
              } else {
                dispatch(setTopperType(opt.id));
              }
            };

            return (
              <div
                key={opt.id}
                role="button"
                tabIndex={disabled ? -1 : 0}
                aria-disabled={disabled}
                onClick={selectTopper}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectTopper();
                  }
                }}
                title={
                  disabled
                    ? !topperTypeCheck.allowed
                      ? topperTypeCheck.reason
                      : 'Topper locked or unavailable'
                    : opt.name
                }
                className={`group relative flex shrink-0 select-none flex-col items-center justify-between rounded-xl border text-center transition-all duration-200 ${
                  disabled
                    ? 'cursor-not-allowed opacity-55'
                    : 'cursor-pointer hover:-translate-y-0.5'
                } ${
                  compact
                    ? 'h-[68px] w-[80px] gap-0.5 px-1.5 py-1'
                    : 'w-[88px] gap-0.5 px-2 py-1.5 sm:w-[98px]'
                } ${
                  active
                    ? 'border-[#D6AD43] ring-1 ring-[#D6AD43]/60 bg-gradient-to-b from-[#D6AD43]/25 to-[#07241B]/75 shadow-[0_8px_20px_rgba(214,173,67,0.22),inset_0_1px_0_rgba(255,255,255,0.16)]'
                    : 'border-white/[0.08] bg-white/[0.04] hover:border-[#D6AD43]/50 hover:bg-white/[0.08]'
                }`}
              >
                <div className="flex w-full items-center justify-between text-[9px] leading-none text-[#9EB5AC]">
                  {showDeleteInsideCard ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isSharedMode) handleRemoveTopperContribution();
                        else dispatch(removeTopper());
                      }}
                      aria-label={`Delete ${opt.name}`}
                      title={`Delete ${opt.name}`}
                      className="flex h-4 w-4 items-center justify-center rounded-full bg-rose-500/25 text-rose-300 transition-colors hover:bg-rose-500/45 hover:text-rose-100"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  ) : (
                    <span className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span className="rounded-full bg-black/30 px-1.5 py-0.5 font-mono text-[8.5px] leading-none text-[#F5D78E]">
                    {placedSlot}/1
                  </span>
                </div>

                <div className="flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                  {isCardSubmitting ? (
                    <Loader2
                      className={`${compact ? 'h-6 w-6' : 'h-7 w-7'} animate-spin text-[#F5D78E]`}
                    />
                  ) : (
                    <Icon
                      className={`${compact ? 'h-7 w-7' : 'h-8 w-8 sm:h-9 sm:w-9'} drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]`}
                      style={{ color: opt.defaultColor }}
                    />
                  )}
                </div>

                <span
                  className={`w-full truncate font-medium leading-tight text-[#F7F3E9] ${
                    compact ? 'text-[9.5px]' : 'text-[10.5px]'
                  }`}
                >
                  {isCardSubmitting ? 'Adding...' : opt.name}
                </span>
              </div>
            );
          })}

        </div>

        <button
          type="button"
          onClick={() => scrollCarouselBy(240)}
          aria-label="Scroll toppers right"
          className={`hidden sm:flex shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/30 bg-[#041410]/80 text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F] ${
            compact ? 'h-7 w-7' : 'h-8 w-8'
          }`}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
