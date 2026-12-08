import { useEffect, useRef, useState } from 'react';
import { trackEvent } from '../../../services/analytics';
import {
  ChevronRight,
  Copy,
  Gift,
  Lock,
  Move,
  Pencil,
  RotateCw,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  clearAllGifts,
  duplicateOrnament,
  removeOrnament,
  selectActiveCatalogId,
  selectLightsConfig,
  selectOrnamentItems,
  selectSelectedOrnamentId,
  setActiveCatalogId,
  updateOrnament,
} from '../../../features/ornaments/ornamentSlice';
import { selectTopperState } from '../../../features/topper/topperSlice';
import {
  removeCloudSharedContribution,
  removeOwnContribution,
  updateCloudSharedContribution,
  updateOwnContribution,
} from '../../../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../../services/firebase/firebase';
import { setActiveSection } from '../../../features/configurator/configuratorSlice';
import { useSliderHistory } from '../../../hooks/useSliderHistory';
import { SIMULATED_CURRENT_USER } from '../../../data/mockSharedTreesData';
import { GIFT_ITEMS } from '../../../data/decorationCatalog';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  countDecorationType,
  getParticipantContribution,
  getPersonalActiveCatalogId,
  getRemainingTypeSlots,
  MAX_ORNAMENTS_PER_TYPE,
  ONE_TYPE_AT_A_TIME_MESSAGE,
} from '../../../utils/contributionRules';

const GIFT_COLORS = [
  '#B91C1C',
  '#15803D',
  '#D6AD43',
  '#2563EB',
  '#E2E8F0',
  '#7C3AED',
];

function getPercent(value, min, max) {
  const clamped = Math.min(max, Math.max(min, Number(value) || 0));
  return (((clamped - min) / (max - min)) * 100).toFixed(2);
}

export default function GiftsPanel({
  onCollapse,
  sharedTree = null,
  selectedSharedDecorationId = null,
  onSelectSharedDecoration = null,
}) {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;
  const useCloudShared = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreviewSession
  );
  const activeCatalogId = useAppSelector(selectActiveCatalogId);
  const personalItems = useAppSelector(selectOrnamentItems);
  const personalLights = useAppSelector(selectLightsConfig);
  const personalTopper = useAppSelector(selectTopperState);
  const personalSelectedId = useAppSelector(selectSelectedOrnamentId);
  const inspectorRef = useRef(null);
  const nudgePositionRef = useRef({ id: null, position: null });

  const isSharedMode = Boolean(sharedTree);
  const sliderHistory = useSliderHistory(isSharedMode);
  const sharedDecorations = isSharedMode ? sharedTree.decorations || [] : [];
  const participantState = isSharedMode
    ? getParticipantContribution(sharedTree, currentUserId)
    : { hasUsedSlot: false, contribution: null, activeDecoration: null };
  const hasUsedSharedSlot = participantState.hasUsedSlot;
  const activeParticipantCatalogId = isSharedMode
    ? participantState.activeCatalogId || null
    : getPersonalActiveCatalogId({
        items: personalItems,
        lights: personalLights,
        topper: personalTopper,
      });
  const myActiveContribution = participantState.activeDecoration;
  const myContributionRecord = participantState.contribution;
  const [typeLockMessage, setTypeLockMessage] = useState('');

  useEffect(() => {
    if (!activeParticipantCatalogId) {
      setTypeLockMessage('');
    }
  }, [activeParticipantCatalogId]);

  const selectedSharedItem = isSharedMode
    ? sharedDecorations.find(
        (d) => d.decorationId === selectedSharedDecorationId
      ) || null
    : null;

  const rawSelected = isSharedMode
    ? selectedSharedItem
      ? {
          ...selectedSharedItem,
          id: selectedSharedItem.decorationId,
          shape: selectedSharedItem.decorationType || 'gift',
          name: selectedSharedItem.name || 'Gift Box',
          position: selectedSharedItem.position || [1, 0, 0],
          rotation: selectedSharedItem.rotation || [0, 0, 0],
          scale: selectedSharedItem.scale ?? 0.34,
          color: selectedSharedItem.color || '#B91C1C',
        }
      : null
    : personalItems.find((i) => i.id === personalSelectedId) || null;

  const selectedGift =
    rawSelected &&
    (rawSelected.shape === 'gift' || rawSelected.category === 'gifts')
      ? rawSelected
      : null;

  useEffect(() => {
    nudgePositionRef.current = {
      id: selectedGift?.id || null,
      position: Array.isArray(selectedGift?.position)
        ? [...selectedGift.position]
        : null,
    };
  }, [selectedGift?.id, selectedGift?.position]);

  const canEditSelected =
    !isSharedMode ||
    (selectedGift && selectedGift.contributorId === currentUserId && !hasUsedSharedSlot);

  useEffect(() => {
    if (selectedGift?.id && inspectorRef.current) {
      inspectorRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedGift?.id]);

  const updateSelectedGift = (changes) => {
    if (!selectedGift || !canEditSelected) return;
    if (isSharedMode) {
      if (useCloudShared) {
        dispatch(
          updateCloudSharedContribution({
            treeId: sharedTree.id,
            decorationId: selectedGift.id,
            contributorId: currentUserId,
            updates: changes,
          })
        );
      } else {
        dispatch(
          updateOwnContribution({
            sharedTreeId: sharedTree.sharedTreeId,
            decorationId: selectedGift.id,
            contributorId: currentUserId,
            updates: changes,
          })
        );
      }
    } else {
      dispatch(updateOrnament({ id: selectedGift.id, changes }));
    }
  };

  const nudgeGroundPosition = (axisIndex, delta) => {
    if (!selectedGift || !canEditSelected) return;
    const currentPosition =
      nudgePositionRef.current.id === selectedGift.id &&
      Array.isArray(nudgePositionRef.current.position)
        ? nudgePositionRef.current.position
        : selectedGift.position;
    const next = [...currentPosition];
    next[axisIndex] = Number((next[axisIndex] + delta).toFixed(3));
    next[1] = 0; // Keep gifts grounded on the snow floor
    nudgePositionRef.current = { id: selectedGift.id, position: next };
    updateSelectedGift({ position: next });
  };

  const placedGiftCount = (
    isSharedMode ? sharedDecorations : personalItems
  ).filter((i) => (i.shape || i.decorationType) === 'gift').length;

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-2 border-b border-[#F7F3E9]/8 pb-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
            Holiday Gifts
          </h2>
          <p className="mt-0.5 text-[10.5px] text-[#8BA399]">
            {isSharedMode
              ? hasUsedSharedSlot
                ? 'Your decoration is complete! Your contributions are now locked.'
                : 'Add or remove gifts within tree limits, then press Finish Decoration when done.'
              : 'Select a gift box, then click the snowy ground around the tree.'}
          </p>
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse panel"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8BA399] hover:bg-white/5 hover:text-[#F7F3E9]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {isSharedMode && hasUsedSharedSlot && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-[#D6AD43]/35 bg-[#D6AD43]/10 p-2.5 text-[11px] text-[#F5D78E]">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
          <div className="space-y-1">
            <p className="font-semibold text-[#F7F3E9]">
              Decoration Complete · Locked
            </p>
            <p className="text-[10.5px] text-[#F5D78E]/90">
              Your decoration is complete! Your contributions are now locked.
            </p>
          </div>
        </div>
      )}

      {typeLockMessage && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] font-medium text-amber-200"
        >
          {typeLockMessage}
        </div>
      )}

      {/* Gift Boxes Grid */}
      <div className="space-y-2">
        {GIFT_ITEMS.map((item) => {
          const active = activeCatalogId === item.id;
          const treeItems = isSharedMode ? sharedTree.decorations || [] : personalItems;
          const remaining = getRemainingTypeSlots(treeItems, item.id, sharedTree);
          const atTypeLimit = remaining <= 0;
          const lockedByActiveType = Boolean(
            activeParticipantCatalogId && activeParticipantCatalogId !== item.id
          );
          const isDisabled = hasUsedSharedSlot || atTypeLimit;
          return (
            <button
              key={item.id}
              type="button"
              disabled={isDisabled}
              aria-disabled={isDisabled || lockedByActiveType}
              title={
                lockedByActiveType
                  ? ONE_TYPE_AT_A_TIME_MESSAGE
                  : undefined
              }
              onClick={() => {
                const selectionCheck = isSharedMode
                  ? canParticipantSelectCatalogType({
                      tree: sharedTree,
                      contributorId: currentUserId,
                      catalogId: item.id,
                    })
                  : canPersonalSelectCatalogType({
                      items: personalItems,
                      lights: personalLights,
                      topper: personalTopper,
                      catalogId: item.id,
                    });
                if (!selectionCheck.allowed) {
                  setTypeLockMessage(selectionCheck.reason);
                  return;
                }
                setTypeLockMessage('');
                dispatch(setActiveSection('gifts'));
                dispatch(setActiveCatalogId(item.id));
              }}
              className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                lockedByActiveType
                  ? 'cursor-not-allowed border-[#F7F3E9]/10 bg-[#051816]/60 text-[#8BA399] opacity-45'
                  : active
                  ? 'border-[#D6AD43] bg-[#D6AD43]/15 text-[#F7F3E9]'
                  : 'border-[#F7F3E9]/10 bg-[#051816]/80 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
              }`}
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15"
                style={{ backgroundColor: `${item.defaultColor}33` }}
              >
                <Gift className="h-4 w-4" style={{ color: item.defaultColor }} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="block truncate text-xs font-medium">
                    {item.name}
                  </span>
                  <span
                    className={`shrink-0 text-[10px] ${
                      atTypeLimit ? 'text-[#FDA4AF]' : 'text-[#8BA399]'
                    }`}
                  >
                    {atTypeLimit ? '0/5 full' : `${remaining}/${MAX_ORNAMENTS_PER_TYPE} available`}
                  </span>
                </div>
                <span className="block text-[10px] text-[#8BA399]">
                  Ground placement around tree base
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Gift Inspector */}
      {selectedGift && (
        <div
          ref={inspectorRef}
          className="mt-4 space-y-3 rounded-xl border border-[#D6AD43]/35 bg-[#051816]/90 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[#D6AD43]">
                Selected: {selectedGift.name}
              </span>
              {isSharedMode && selectedGift.contributorName && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-[#8BA399]">
                  <UserCheck className="h-3 w-3 text-[#D6AD43]" />
                  Added by {selectedGift.contributorName}
                </span>
              )}
            </div>
            {canEditSelected && (
              <div className="flex items-center gap-1">
                {!isSharedMode && (
                  <button
                    type="button"
                    onClick={() => dispatch(duplicateOrnament(selectedGift.id))}
                    title="Duplicate"
                    aria-label="Duplicate gift"
                    className="rounded-md p-1 text-[#F7F3E9]/70 hover:bg-white/10 hover:text-[#D6AD43]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    if (isSharedMode) {
                      if (useCloudShared) {
                        try {
                          await dispatch(
                            removeCloudSharedContribution({
                              treeId: sharedTree.id,
                              decorationId: selectedGift.id,
                              contributorId: currentUserId,
                            })
                          ).unwrap();
                          onSelectSharedDecoration?.(null);
                        } catch {
                          // Error surfaced via lastRuleMessage
                        }
                      } else {
                        dispatch(
                          removeOwnContribution({
                            sharedTreeId: sharedTree.sharedTreeId,
                            decorationId: selectedGift.id,
                            contributorId: currentUserId,
                          })
                        );
                        onSelectSharedDecoration?.(null);
                      }
                    } else {
                      dispatch(removeOrnament(selectedGift.id));
                      trackEvent('decoration_removed', {
                        tree_type: 'personal',
                        decoration_type: 'gift',
                      });
                    }
                  }}
                  title="Delete"
                  aria-label="Delete gift"
                  className="rounded-md p-1 text-rose-400 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {!canEditSelected ? (
            <p className="rounded-lg border border-[#F7F3E9]/10 bg-white/5 px-2.5 py-2 text-[10.5px] text-[#8BA399]">
              Only {selectedGift.contributorName || 'the contributor'} can edit or remove this gift.
            </p>
          ) : (
            <>
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium text-[#8BA399]">
                  <Move className="h-3 w-3 text-[#D6AD43]" />
                  <span>Move Around Base (X / Z)</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-[10px] sm:gap-1">
                  <button
                    type="button"
                    onClick={() => nudgeGroundPosition(0, -0.1)}
                    className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
                  >
                    -X
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeGroundPosition(0, 0.1)}
                    className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
                  >
                    +X
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeGroundPosition(2, -0.1)}
                    className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
                  >
                    -Z
                  </button>
                  <button
                    type="button"
                    onClick={() => nudgeGroundPosition(2, 0.1)}
                    className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
                  >
                    +Z
                  </button>
                </div>
              </div>

              <label className="block">
                <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
                  <span>Size</span>
                  <span className="font-mono text-[#F7F3E9]">
                    {selectedGift.scale.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="0.55"
                  step="0.02"
                  value={selectedGift.scale}
                  style={{ '--pct': `${getPercent(selectedGift.scale, 0.2, 0.55)}%` }}
                  {...sliderHistory}
                  onChange={(e) =>
                    updateSelectedGift({ scale: Number(e.target.value) })
                  }
                  className="ct-range w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex items-center justify-between text-[10px] text-[#8BA399]">
                  <span className="flex items-center gap-1">
                    <RotateCw className="h-3 w-3 text-[#D6AD43]" />
                    Rotate
                  </span>
                  <span className="font-mono text-[#F7F3E9]">
                    {Math.round((selectedGift.rotation[1] * 180) / Math.PI)}°
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={Math.PI * 2}
                  step="0.1"
                  value={selectedGift.rotation[1]}
                  style={{
                    '--pct': `${getPercent(selectedGift.rotation[1], 0, Math.PI * 2)}%`,
                  }}
                  {...sliderHistory}
                  onChange={(e) =>
                    updateSelectedGift({
                      rotation: [0, Number(e.target.value), 0],
                    })
                  }
                  className="ct-range w-full"
                />
              </label>

              <div className="flex items-center gap-1.5 pt-1">
                {GIFT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateSelectedGift({ color: hex })}
                    className={`h-5 w-5 rounded-full border ${
                      selectedGift.color === hex
                        ? 'border-[#D6AD43] ring-1 ring-[#D6AD43]'
                        : 'border-white/20'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <label className="relative flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#0B291F]">
                  <Pencil className="h-2.5 w-2.5 text-[#F7F3E9]/70" />
                  <input
                    type="color"
                    value={selectedGift.color}
                    onChange={(e) =>
                      updateSelectedGift({ color: e.target.value })
                    }
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </>
          )}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-[#F7F3E9]/8 pt-3 text-[11px]">
        <span className="text-[#8BA399]">
          Gifts Placed: <strong className="text-[#F7F3E9]">{placedGiftCount}</strong>
        </span>
        {!isSharedMode && placedGiftCount > 0 && (
          <button
            type="button"
            onClick={() => dispatch(clearAllGifts())}
            className="text-rose-400 hover:text-rose-300"
          >
            Clear All
          </button>
        )}
      </div>
    </div>
  );
}
