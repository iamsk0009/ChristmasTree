import { useEffect, useRef, useState } from 'react';
import { trackEvent } from '../../../services/analytics';
import {
  Bell,
  ChevronRight,
  Circle,
  Copy,
  Gift,
  Lock,
  Move,
  Pencil,
  Ribbon,
  RotateCw,
  Snowflake,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  clearAllTreeDecorations,
  duplicateOrnament,
  removeOrnament,
  selectActiveCatalogId,
  selectActiveDecorCategory,
  selectLightsConfig,
  selectOrnamentItems,
  selectSelectedOrnamentId,
  setActiveCatalogId,
  setActiveCategory,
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
import { DECOR_CATEGORIES, ORNAMENT_ITEMS } from '../../../data/decorationCatalog';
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

const SHAPE_ICONS = {
  bauble: Circle,
  bell: Bell,
  star: Star,
  snowman: Snowflake,
  candycane: Sparkles,
  gift: Gift,
  bow: Ribbon,
};

const QUICK_COLORS = [
  '#D92626',
  '#D6AD43',
  '#2563EB',
  '#15803D',
  '#E2E8F0',
  '#EC4899',
];

function getPercent(value, min, max) {
  const clamped = Math.min(max, Math.max(min, Number(value) || 0));
  return (((clamped - min) / (max - min)) * 100).toFixed(2);
}

export default function DecoratePanel({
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
  const activeCategory = useAppSelector(selectActiveDecorCategory);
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
    ? sharedDecorations.find((d) => d.decorationId === selectedSharedDecorationId) || null
    : null;
  const rawSelectedItem = isSharedMode
    ? selectedSharedItem
      ? {
          ...selectedSharedItem,
          id: selectedSharedItem.decorationId,
          shape: selectedSharedItem.decorationType,
          name:
            selectedSharedItem.name ||
            selectedSharedItem.decorationType ||
            'Decoration',
          position: selectedSharedItem.position || [0, 1, 0],
          rotation: selectedSharedItem.rotation || [0, 0, 0],
          scale: selectedSharedItem.scale ?? 0.16,
          color: selectedSharedItem.color || '#D92626',
        }
      : null
    : personalItems.find((i) => i.id === personalSelectedId) || null;

  const selectedItem =
    rawSelectedItem &&
    (rawSelectedItem.shape || rawSelectedItem.decorationType) !== 'gift' &&
    rawSelectedItem.category !== 'gifts'
      ? rawSelectedItem
      : null;

  useEffect(() => {
    nudgePositionRef.current = {
      id: selectedItem?.id || null,
      position: Array.isArray(selectedItem?.position)
        ? [...selectedItem.position]
        : null,
    };
  }, [selectedItem?.id, selectedItem?.position]);

  const canEditSelected =
    !isSharedMode ||
    (selectedItem && selectedItem.contributorId === currentUserId && !hasUsedSharedSlot);

  useEffect(() => {
    if (selectedItem?.id && inspectorRef.current) {
      inspectorRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedItem?.id]);

  const placedOrnamentCount = (
    isSharedMode ? sharedDecorations : personalItems
  ).filter((i) => (i.shape || i.decorationType) !== 'gift' && i.category !== 'gifts').length;

  const filteredCatalog =
    activeCategory === 'all'
      ? ORNAMENT_ITEMS
      : ORNAMENT_ITEMS.filter((d) => d.category === activeCategory);

  const updateSelectedItem = (changes) => {
    if (!selectedItem || !canEditSelected) return;
    if (isSharedMode) {
      if (useCloudShared) {
        dispatch(
          updateCloudSharedContribution({
            treeId: sharedTree.id,
            decorationId: selectedItem.id,
            contributorId: currentUserId,
            updates: changes,
          })
        );
      } else {
        dispatch(
          updateOwnContribution({
            sharedTreeId: sharedTree.sharedTreeId,
            decorationId: selectedItem.id,
            contributorId: currentUserId,
            updates: changes,
          })
        );
      }
    } else {
      dispatch(updateOrnament({ id: selectedItem.id, changes }));
    }
  };

  const nudgePosition = (axisIndex, delta) => {
    if (!selectedItem || !canEditSelected) return;
    const currentPosition =
      nudgePositionRef.current.id === selectedItem.id &&
      Array.isArray(nudgePositionRef.current.position)
        ? nudgePositionRef.current.position
        : selectedItem.position;
    const next = [...currentPosition];
    next[axisIndex] = Number((next[axisIndex] + delta).toFixed(3));
    nudgePositionRef.current = { id: selectedItem.id, position: next };
    updateSelectedItem({ position: next });
  };

  return (
    <div className="p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-2 border-b border-[#F7F3E9]/8 pb-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
            {isSharedMode && !hasUsedSharedSlot ? 'Add Your Decoration' : 'Decoration'}
          </h2>
          <p className="mt-0.5 text-[10.5px] text-[#8BA399]">
            {isSharedMode
              ? hasUsedSharedSlot
                ? 'Your decoration is complete! Your contributions are now locked.'
                : 'Add, edit, or delete decorations within tree limits, then press Finish Decoration when done.'
              : 'Select an item, then click the tree to place.'}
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

      {/* Category Filter Pills */}
      <div className="mb-3 flex flex-nowrap gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:gap-1 sm:overflow-visible sm:pb-0">
        {DECOR_CATEGORIES.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => dispatch(setActiveCategory(cat.id))}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors sm:py-0.5 sm:text-[10px] ${
                active
                  ? 'bg-[#D6AD43] text-[#071C16]'
                  : 'border border-[#F7F3E9]/10 text-[#8BA399] hover:text-[#F7F3E9]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Type Lock Message */}
      {typeLockMessage && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] font-medium text-amber-200"
        >
          {typeLockMessage}
        </div>
      )}

      {/* Catalog Grid */}
      <div className="grid grid-cols-2 gap-2">
        {filteredCatalog.map((item) => {
          const active = activeCatalogId === item.id;
          const Icon = SHAPE_ICONS[item.shape] || Sparkles;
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
                  : atTypeLimit
                  ? `Limit reached (${MAX_ORNAMENTS_PER_TYPE}/${MAX_ORNAMENTS_PER_TYPE})`
                  : `${remaining}/${MAX_ORNAMENTS_PER_TYPE} available`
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
                dispatch(setActiveSection('decorate'));
                dispatch(setActiveCatalogId(item.id));
              }}
              className={`flex min-h-[46px] items-center gap-2 rounded-xl border p-2 text-left transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                lockedByActiveType
                  ? 'cursor-not-allowed border-[#F7F3E9]/10 bg-[#051816]/60 text-[#8BA399] opacity-45'
                  : active
                  ? 'border-[#D6AD43] bg-[#D6AD43]/15 text-[#F7F3E9]'
                  : 'border-[#F7F3E9]/10 bg-[#051816]/80 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
              }`}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/15"
                style={{ backgroundColor: `${item.defaultColor}33` }}
              >
                <Icon className="h-3.5 w-3.5" style={{ color: item.defaultColor }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[10.5px] font-medium">
                  {item.name}
                </span>
                <span
                  className={`block text-[9px] ${
                    atTypeLimit ? 'text-[#FDA4AF]' : 'text-[#8BA399]/80'
                  }`}
                >
                  {atTypeLimit ? '0/5 full' : `${remaining}/${MAX_ORNAMENTS_PER_TYPE} available`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Placed Ornament Inspector */}
      {selectedItem && (
        <div
          ref={inspectorRef}
          className="mt-4 space-y-3 rounded-xl border border-[#D6AD43]/35 bg-[#051816]/90 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block truncate text-xs font-semibold text-[#D6AD43]">
                Selected: {selectedItem.name}
              </span>
              {isSharedMode && selectedItem.contributorName && (
                <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-[#8BA399]">
                  <UserCheck className="h-3 w-3 text-[#D6AD43]" />
                  Added by {selectedItem.contributorName}
                </span>
              )}
            </div>
            {canEditSelected && (
              <div className="flex items-center gap-1">
                {!isSharedMode && (
                  <button
                    type="button"
                    onClick={() => dispatch(duplicateOrnament(selectedItem.id))}
                    title="Duplicate"
                    aria-label="Duplicate ornament"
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
                              decorationId: selectedItem.id,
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
                            decorationId: selectedItem.id,
                            contributorId: currentUserId,
                          })
                        );
                        onSelectSharedDecoration?.(null);
                      }
                    } else {
                      dispatch(removeOrnament(selectedItem.id));
                      trackEvent('decoration_removed', {
                        tree_type: 'personal',
                        decoration_type:
                          selectedItem.category === 'gifts' || selectedItem.shape === 'gift'
                            ? 'gift'
                            : 'ornament',
                      });
                    }
                  }}
                  title="Delete"
                  aria-label="Delete ornament"
                  className="rounded-md p-1 text-rose-400 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {!canEditSelected ? (
            <p className="rounded-lg border border-[#F7F3E9]/10 bg-white/5 px-2.5 py-2 text-[10.5px] text-[#8BA399]">
              Only {selectedItem.contributorName || 'the contributor'} can edit or remove this decoration.
            </p>
          ) : (
            <>

          {/* Position Nudge */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium text-[#8BA399]">
              <Move className="h-3 w-3 text-[#D6AD43]" />
              <span>Move (X / Y / Z)</span>
            </div>
            <div className="grid grid-cols-6 gap-1 text-[10px]">
              <button
                type="button"
                onClick={() => nudgePosition(0, -0.08)}
                className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
              >
                -X
              </button>
              <button
                type="button"
                onClick={() => nudgePosition(0, 0.08)}
                className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
              >
                +X
              </button>
              <button
                type="button"
                onClick={() => nudgePosition(1, -0.08)}
                className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
              >
                -Y
              </button>
              <button
                type="button"
                onClick={() => nudgePosition(1, 0.08)}
                className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
              >
                +Y
              </button>
              <button
                type="button"
                onClick={() => nudgePosition(2, -0.08)}
                className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
              >
                -Z
              </button>
              <button
                type="button"
                onClick={() => nudgePosition(2, 0.08)}
                className="rounded border border-[#F7F3E9]/10 py-1.5 hover:border-[#D6AD43]/50 sm:py-1"
              >
                +Z
              </button>
            </div>
          </div>

          {/* Size */}
          <label className="block">
            <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
              <span>Size</span>
              <span className="font-mono text-[#F7F3E9]">
                {selectedItem.scale.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="0.08"
              max="0.55"
              step="0.02"
              value={selectedItem.scale}
              style={{ '--pct': `${getPercent(selectedItem.scale, 0.08, 0.55)}%` }}
              {...sliderHistory}
              onChange={(e) =>
                updateSelectedItem({ scale: Number(e.target.value) })
              }
              className="ct-range w-full"
            />
          </label>

          {/* Rotation Y */}
          <label className="block">
            <div className="mb-1 flex items-center justify-between text-[10px] text-[#8BA399]">
              <span className="flex items-center gap-1">
                <RotateCw className="h-3 w-3 text-[#D6AD43]" />
                Rotate
              </span>
              <span className="font-mono text-[#F7F3E9]">
                {Math.round((selectedItem.rotation[1] * 180) / Math.PI)}°
              </span>
            </div>
            <input
              type="range"
              min="0"
              max={Math.PI * 2}
              step="0.1"
              value={selectedItem.rotation[1]}
              style={{
                '--pct': `${getPercent(selectedItem.rotation[1], 0, Math.PI * 2)}%`,
              }}
              {...sliderHistory}
              onChange={(e) =>
                updateSelectedItem({ rotation: [0, Number(e.target.value), 0] })
              }
              className="ct-range w-full"
            />
          </label>

          {/* Color */}
          <div className="flex items-center gap-1.5 pt-1">
            {QUICK_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => updateSelectedItem({ color: hex })}
                className={`h-5 w-5 rounded-full border ${
                  selectedItem.color === hex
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
                value={selectedItem.color}
                onChange={(e) => updateSelectedItem({ color: e.target.value })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>
          </>
          )}
        </div>
      )}

      {/* Placed Decorations Count & Clear All */}
      {!isSharedMode && placedOrnamentCount > 0 && (
        <div className="mt-4 flex items-center justify-between border-t border-[#F7F3E9]/8 pt-3 text-[11px]">
          <span className="text-[#8BA399]">
            Placed: <strong className="text-[#F7F3E9]">{placedOrnamentCount}</strong>
          </span>
          <button
            type="button"
            onClick={() => dispatch(clearAllTreeDecorations())}
            className="text-rose-400 hover:text-rose-300"
          >
            Clear All
          </button>
        </div>
      )}
      {isSharedMode && (
        <div className="mt-4 flex items-center justify-between border-t border-[#F7F3E9]/8 pt-3 text-[11px]">
          <span className="text-[#8BA399]">
            Group Decorations: <strong className="text-[#F7F3E9]">{sharedDecorations.length}</strong>
          </span>
        </div>
      )}
    </div>
  );
}
