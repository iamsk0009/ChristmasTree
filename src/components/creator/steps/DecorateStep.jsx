import { useRef, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Circle,
  Gift,
  GripVertical,
  Layers,
  Lightbulb,
  Lock,
  Ribbon,
  Snowflake,
  Sparkles,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  removeOrnament,
  selectActiveCatalogId,
  selectLightsConfig,
  selectOrnamentItems,
  selectOrnament,
  selectSelectedOrnamentId,
  setActiveCatalogId,
  setLightsConfig,
} from '../../../features/ornaments/ornamentSlice';
import {
  selectActiveSection,
  setActiveSection,
} from '../../../features/configurator/configuratorSlice';
import {
  selectFrostAmount,
  setFrostAmount,
} from '../../../features/tree/treeSlice';
import { removeTopper, selectTopperState } from '../../../features/topper/topperSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../../features/auth/authSlice';
import {
  removeCloudSharedContribution,
  removeOwnContribution,
} from '../../../features/savedTrees/savedTreesSlice';
import { isFirebaseConfigured } from '../../../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../../../data/mockSharedTreesData';
import { GIFT_ITEMS, ORNAMENT_ITEMS } from '../../../data/decorationCatalog';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  countDecorationType,
  countParticipantDecorationType,
  getParticipantContribution,
  MAX_ORNAMENTS_PER_TYPE,
} from '../../../utils/contributionRules';
import { buildMyDecorationsList } from '../../../utils/myDecorationsHelper';
import { useSharedTreeOwnerConfig } from '../../../hooks/useSharedTreeOwnerConfig';
import { useSliderHistory } from '../../../hooks/useSliderHistory';
import { trackEvent } from '../../../services/analytics';
import LightsPanel from '../../ui/panels/LightsPanel';
import TopperPanel from '../../ui/panels/TopperPanel';
import DecorationThumbnail from '../DecorationThumbnail';

const DECORATE_TABS = [
  { id: 'ornaments', label: 'Ornaments', Icon: Sparkles },
  { id: 'lights', label: 'Lights', Icon: Lightbulb },
  { id: 'gifts', label: 'Gifts', Icon: Gift },
  { id: 'topper', label: 'Topper', Icon: Star },
  { id: 'snow', label: 'Snow', Icon: Snowflake },
  { id: 'my-decorations', label: 'My Decorations', Icon: Layers },
];

const SHAPE_ICONS = {
  bauble: Circle,
  bell: Bell,
  star: Star,
  snowman: Snowflake,
  candycane: Ribbon,
  gingerbread: User,
  gift: Gift,
};

export default function DecorateStep({
  sharedTree = null,
  selectedSharedDecorationId = null,
  onSelectSharedDecoration = null,
  onStartPaletteDrag = null,
  activeCategory: controlledCategory = null,
  onSelectCategory = null,
  hideCategoryTabs = false,
  compact = false,
}) {
  const dispatch = useAppDispatch();
  const activeSection = useAppSelector(selectActiveSection);
  const activeCatalogId = useAppSelector(selectActiveCatalogId);
  const personalItems = useAppSelector(selectOrnamentItems);
  const personalSelectedId = useAppSelector(selectSelectedOrnamentId);
  const personalLights = useAppSelector(selectLightsConfig);
  const personalTopper = useAppSelector(selectTopperState);
  const reduxFrost = useAppSelector(selectFrostAmount);

  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;
  const useCloudShared = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreviewSession
  );

  const {
    isSharedMode: isShared,
    isOwner,
    treeConfiguration: sharedTreeConfig,
    updateSharedConfig,
  } = useSharedTreeOwnerConfig(sharedTree);
  const frostSlider = useSliderHistory();

  const [internalTab, setInternalTab] = useState(() =>
    activeSection === 'gifts' || activeSection === 'ornaments'
      ? 'gifts'
      : activeSection === 'lights'
        ? 'lights'
        : activeSection === 'topper'
          ? 'topper'
          : 'ornaments'
  );
  const rawTab = controlledCategory || internalTab;
  const activeTab =
    isShared && rawTab === 'my-decorations' ? 'ornaments' : rawTab;
  const visibleTabs = isShared
    ? DECORATE_TABS.filter((tab) => tab.id !== 'my-decorations')
    : DECORATE_TABS;

  const pointerStartRef = useRef(null);
  const carouselRef = useRef(null);

  const scrollCarouselBy = (deltaX) => {
    carouselRef.current?.scrollBy({ left: deltaX, behavior: 'smooth' });
  };

  const participantContrib = isShared
    ? getParticipantContribution(sharedTree, currentUserId)
    : null;
  const isLocked = Boolean(isShared && participantContrib?.isCompleted);
  const frostAmount = isShared ? sharedTreeConfig?.frostAmount ?? 0 : reduxFrost;
  const snowReadOnly = isShared && !isOwner;

  const itemsList = isShared ? sharedTree?.decorations || [] : personalItems;
  const selectedId = isShared ? selectedSharedDecorationId : personalSelectedId;
  const selectedPlaced = selectedId
    ? itemsList.find(
        (item) =>
          (item?.decorationId || item?.id) === selectedId ||
          item?.id === selectedId ||
          item?.decorationId === selectedId
      ) || null
    : null;

  const canDeleteSelected = Boolean(
    selectedPlaced &&
      (!isShared ||
        (!isLocked && selectedPlaced.contributorId === currentUserId))
  );

  const handleTabChange = (tabId) => {
    setInternalTab(tabId);
    onSelectCategory?.(tabId);
    if (tabId === 'gifts') {
      dispatch(setActiveSection('gifts'));
      if (!GIFT_ITEMS.some((g) => g.id === activeCatalogId)) {
        dispatch(setActiveCatalogId(GIFT_ITEMS[0].id));
      }
    } else if (tabId === 'ornaments') {
      dispatch(setActiveSection('decorate'));
      if (!ORNAMENT_ITEMS.some((o) => o.id === activeCatalogId)) {
        dispatch(setActiveCatalogId(ORNAMENT_ITEMS[0].id));
      }
    } else if (tabId === 'lights') {
      dispatch(setActiveSection('lights'));
    } else if (tabId === 'topper') {
      dispatch(setActiveSection('topper'));
    }
  };

  const [isDeletingSelected, setIsDeletingSelected] = useState(false);

  const handleDeleteSelected = async () => {
    if (!selectedPlaced || !canDeleteSelected || isDeletingSelected) return;
    const decId = selectedPlaced.decorationId || selectedPlaced.id;
    if (isShared) {
      setMyDecorError('');
      if (useCloudShared) {
        setIsDeletingSelected(true);
        try {
          await dispatch(
            removeCloudSharedContribution({
              treeId: sharedTree.id,
              decorationId: decId,
              contributorId: currentUserId,
            })
          ).unwrap();
          onSelectSharedDecoration?.(null);
        } catch (err) {
          setMyDecorError(
            typeof err === 'string'
              ? err
              : err?.message || 'Could not delete selected decoration.'
          );
        } finally {
          setIsDeletingSelected(false);
        }
      } else {
        dispatch(
          removeOwnContribution({
            sharedTreeId: sharedTree.sharedTreeId,
            decorationId: decId,
            contributorId: currentUserId,
          })
        );
        onSelectSharedDecoration?.(null);
      }
    } else {
      dispatch(removeOrnament(decId));
      trackEvent('decoration_removed', {
        tree_type: 'personal',
        decoration_type:
          selectedPlaced.category === 'gifts' || selectedPlaced.shape === 'gift'
            ? 'gift'
            : 'ornament',
      });
    }
  };

  const [deletingMyId, setDeletingMyId] = useState(null);
  const [myDecorError, setMyDecorError] = useState('');

  const myDecorations = !isShared
    ? buildMyDecorationsList({
        isShared: false,
        personalItems,
        personalLights,
        personalTopper,
      })
    : [];

  const handleSelectMyDecoration = (entry) => {
    if (!entry || isShared) return;
    if (entry.isSelectableOnTree && entry.id) {
      dispatch(selectOrnament(entry.id));
      return;
    }
    if (entry.kind === 'lights') {
      handleTabChange('lights');
    } else if (entry.kind === 'topper') {
      handleTabChange('topper');
    }
  };

  const handleDeleteMyDecoration = async (entry) => {
    if (!entry || !entry.canDelete || deletingMyId || isShared) return;
    setMyDecorError('');

    if (entry.kind === 'lights') {
      dispatch(setLightsConfig({ enabled: false }));
      trackEvent('decoration_removed', {
        tree_type: 'personal',
        decoration_type: 'lights',
      });
    } else if (entry.kind === 'topper') {
      dispatch(removeTopper());
      trackEvent('decoration_removed', {
        tree_type: 'personal',
        decoration_type: 'topper',
      });
    } else {
      dispatch(removeOrnament(entry.id));
      trackEvent('decoration_removed', {
        tree_type: 'personal',
        decoration_type: entry.kind === 'gift' ? 'gift' : 'ornament',
      });
    }
  };

  const catalogList = activeTab === 'gifts' ? GIFT_ITEMS : ORNAMENT_ITEMS;

  const handleCardPointerDown = (item, e, disabled) => {
    if (disabled || isLocked) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerStartRef.current = {
      item,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startedDrag: false,
    };

    const onMove = (moveEvent) => {
      const start = pointerStartRef.current;
      if (!start || moveEvent.pointerId !== start.pointerId || start.startedDrag) {
        return;
      }
      const dx = moveEvent.clientX - start.startX;
      const dy = moveEvent.clientY - start.startY;
      // On touch, require upward drag (dy < -12) so horizontal list scrolling stays smooth;
      // on mouse, any drag > 6px starts placement drag.
      const shouldStartDrag =
        moveEvent.pointerType === 'touch'
          ? dy < -12 && Math.abs(dy) > Math.abs(dx)
          : Math.hypot(dx, dy) > 6;

      if (shouldStartDrag) {
        start.startedDrag = true;
        cleanup();
        dispatch(setActiveCatalogId(item.id));
        dispatch(setActiveSection(activeTab === 'gifts' ? 'gifts' : 'decorate'));
        onStartPaletteDrag?.(item, moveEvent);
      }
    };

    const onEnd = () => {
      cleanup();
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      pointerStartRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  return (
    <div className="space-y-1.5">
      {/* Category Tabs (Mobile Drawer Only — Desktop uses right sidebar) */}
      {!hideCategoryTabs && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#D6AD43]/18 pb-1.5">
          <div className="ct-scroll flex flex-1 items-center gap-1.5 overflow-x-auto sm:justify-center [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {visibleTabs.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleTabChange(id)}
                  className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] font-semibold text-[#061812] shadow-[0_3px_12px_rgba(214,173,67,0.32)]'
                      : 'border border-[#D6AD43]/28 bg-[#041410]/75 text-[#D8E5DF] hover:border-[#D6AD43]/60 hover:text-[#F7F3E9]'
                  }`}
                >
                  <Icon
                    className={`h-3 w-3 ${
                      active ? 'text-[#061812]' : 'text-[#D6AD43]'
                    }`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab Content */}
      {isShared && selectedPlaced && canDeleteSelected && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D6AD43]/35 bg-[#041410]/85 px-3 py-1 text-xs">
          <span className="truncate text-[#E2ECE8]">
            Selected:{' '}
            <strong className="font-semibold text-[#F5D78E]">
              {selectedPlaced.name || 'Decoration'}
            </strong>
          </span>
          <button
            type="button"
            disabled={isDeletingSelected}
            onClick={handleDeleteSelected}
            aria-label={`Delete selected ${selectedPlaced.name || 'decoration'}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            <span>{isDeletingSelected ? 'Deleting...' : 'Delete'}</span>
          </button>
        </div>
      )}

      {(activeTab === 'ornaments' || activeTab === 'gifts') && (
        <div className="space-y-1">
          {isLocked && (
            <div className="flex items-center gap-2 rounded-xl border border-[#D6AD43]/30 bg-[#041410]/85 px-3 py-1.5 text-xs text-[#F5D78E]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
              <span>Your decoration is completed and locked for this shared tree.</span>
            </div>
          )}

          {!isShared && selectedPlaced && canDeleteSelected && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D6AD43]/35 bg-[#041410]/85 px-3 py-1 text-xs">
              <span className="truncate text-[#E2ECE8]">
                Selected:{' '}
                <strong className="font-semibold text-[#F5D78E]">
                  {selectedPlaced.name || 'Decoration'}
                </strong>
              </span>
              <button
                type="button"
                disabled={isDeletingSelected}
                onClick={handleDeleteSelected}
                aria-label={`Delete selected ${selectedPlaced.name || 'decoration'}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-500/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>{isDeletingSelected ? 'Deleting...' : 'Delete'}</span>
              </button>
            </div>
          )}

          {isShared && myDecorError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-medium text-rose-200"
            >
              {myDecorError}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollCarouselBy(-240)}
              aria-label="Scroll decorations left"
              className={`hidden sm:flex shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/30 bg-[#041410]/80 text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F] ${
                compact ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>

            <div
              ref={carouselRef}
              className={`ct-scroll flex flex-1 touch-pan-x items-stretch overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
                compact ? 'gap-1.5 py-0.5' : 'gap-2 pb-0.5 pt-0.5'
              }`}
            >
            {catalogList.map((item) => {
              const placedCount = countDecorationType(itemsList, item.id);
              const myPlacedCount = isShared
                ? countParticipantDecorationType({
                    items: itemsList,
                    catalogId: item.id,
                    isShared: true,
                    contributorId: currentUserId,
                  })
                : placedCount;
              const remaining = Math.max(0, MAX_ORNAMENTS_PER_TYPE - myPlacedCount);
              const selectionCheck = isShared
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
              const disabled = isLocked || remaining <= 0 || !selectionCheck.allowed;
              const isSelectedPlaced = Boolean(
                selectedPlaced &&
                  (selectedPlaced.catalogId === item.id ||
                    (!selectedPlaced.catalogId &&
                      selectedPlaced.shape === item.shape &&
                      selectedPlaced.color === item.defaultColor))
              );
              const active = activeCatalogId === item.id || isSelectedPlaced;

              const selectCard = () => {
                if (disabled) return;
                dispatch(setActiveCatalogId(item.id));
                dispatch(
                  setActiveSection(activeTab === 'gifts' ? 'gifts' : 'decorate')
                );
              };

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={disabled ? -1 : 0}
                  aria-disabled={disabled}
                  onPointerDown={(e) => handleCardPointerDown(item, e, disabled)}
                  onClick={selectCard}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectCard();
                    }
                  }}
                  title={
                    !selectionCheck.allowed
                      ? selectionCheck.reason
                      : `Drag onto tree or tap to select ${item.name}`
                  }
                  className={`group relative flex shrink-0 touch-pan-x select-none flex-col items-center justify-between rounded-xl border text-center transition-all duration-200 ${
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
                    <GripVertical className="h-2.5 w-2.5 opacity-60 transition-opacity group-hover:opacity-100" />
                    <span className="rounded-full bg-black/30 px-1.5 py-0.5 font-mono text-[8.5px] leading-none text-[#F5D78E]">
                      {placedCount}/{MAX_ORNAMENTS_PER_TYPE}
                    </span>
                  </div>
                  <div className="flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                    <DecorationThumbnail
                      item={item}
                      className={compact ? 'h-8 w-8' : 'h-9 w-9 sm:h-10 sm:w-10'}
                    />
                  </div>
                  <span
                    className={`w-full truncate font-medium leading-tight text-[#F7F3E9] ${
                      compact ? 'text-[9.5px]' : 'text-[10.5px]'
                    }`}
                  >
                    {item.name}
                  </span>
                </div>
              );
            })}
            </div>

            <button
              type="button"
              onClick={() => scrollCarouselBy(240)}
              aria-label="Scroll decorations right"
              className={`hidden sm:flex shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/30 bg-[#041410]/80 text-[#F5D78E] transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F] ${
                compact ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'lights' && (
        compact ? (
          <LightsPanel sharedTree={sharedTree} compact />
        ) : (
          <div className="ct-scroll max-h-[168px] overflow-y-auto rounded-xl border border-[#F7F3E9]/10 bg-[#041410]/55 p-2">
            <LightsPanel sharedTree={sharedTree} />
          </div>
        )
      )}

      {activeTab === 'topper' && (
        compact ? (
          <TopperPanel sharedTree={sharedTree} compact />
        ) : (
          <div className="ct-scroll max-h-[168px] overflow-y-auto rounded-xl border border-[#F7F3E9]/10 bg-[#041410]/55 p-2">
            <TopperPanel sharedTree={sharedTree} />
          </div>
        )
      )}

      {activeTab === 'snow' && (
        <div className={compact ? 'py-0.5' : 'pt-0.5'}>
          <label
            className={`flex flex-col justify-center rounded-xl border border-white/[0.08] bg-[#04231B]/38 px-4 ${
              compact ? 'h-[68px] gap-2' : 'gap-2 py-3'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-[#E2ECE8]">
              <span className="flex items-center gap-1.5 font-medium">
                <Snowflake className="h-3.5 w-3.5 text-[#D6AD43]" />
                <span>Branch Frost</span>
              </span>
              <span className="font-mono text-xs font-semibold text-[#F5D78E]">
                {Math.round(frostAmount * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              disabled={snowReadOnly}
              value={frostAmount}
              style={{
                '--pct': `${(Math.min(1, Math.max(0, Number(frostAmount) || 0)) * 100).toFixed(2)}%`,
              }}
              onPointerDown={isShared ? undefined : frostSlider.onPointerDown}
              onPointerUp={isShared ? undefined : frostSlider.onPointerUp}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (isShared) {
                  updateSharedConfig({
                    treeConfiguration: {
                      ...(sharedTreeConfig || {}),
                      frostAmount: v,
                    },
                  });
                }
                else dispatch(setFrostAmount(v));
              }}
              className="ct-range w-full"
            />
          </label>
        </div>
      )}
      {!isShared && activeTab === 'my-decorations' && (
        <div className="space-y-1.5">
          {myDecorations.length === 0 ? (
            <div className="flex min-h-[68px] items-center justify-center rounded-xl border border-white/[0.08] bg-[#04231B]/38 px-4 py-2 text-center text-xs text-[#B8CCC3]">
              No decorations added yet. Place ornaments, gifts, lights, or a topper to see them here.
            </div>
          ) : (
            <div className="ct-scroll flex items-stretch gap-2 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {myDecorations.map((entry) => {
                const isSelectedEntry = Boolean(
                  entry.isSelectableOnTree && selectedId && selectedId === entry.id
                );
                const isDeletingThis = deletingMyId === entry.id;
                return (
                  <div
                    key={`${entry.kind}-${entry.id}`}
                    className={`group flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 transition-all ${
                      isSelectedEntry
                        ? 'border-[#D6AD43] ring-1 ring-[#D6AD43]/60 bg-gradient-to-b from-[#D6AD43]/25 to-[#07241B]/75 shadow-[0_6px_16px_rgba(214,173,67,0.22)]'
                        : 'border-white/[0.08] bg-white/[0.04] hover:border-[#D6AD43]/45 hover:bg-white/[0.08]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectMyDecoration(entry)}
                      className="flex items-center gap-2 text-left"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-[#041410]/70">
                        {entry.kind === 'lights' ? (
                          <Lightbulb
                            className="h-4.5 w-4.5"
                            style={{ color: entry.color || '#F5D78E' }}
                          />
                        ) : entry.kind === 'topper' ? (
                          <Star
                            className="h-4.5 w-4.5"
                            style={{ color: entry.color || '#FACC15' }}
                          />
                        ) : (
                          <DecorationThumbnail
                            item={entry.catalogItem}
                            className="h-8 w-8"
                          />
                        )}
                      </div>
                      <div className="min-w-0 max-w-[130px]">
                        <p className="truncate text-[11px] font-semibold text-[#F7F3E9]">
                          {entry.name}
                        </p>
                        <div className="flex items-center gap-1.5 text-[9.5px] text-[#9EB5AC]">
                          <span className="rounded bg-[#D6AD43]/15 px-1.5 py-0.5 text-[9px] font-medium text-[#F5D78E]">
                            {entry.category}
                          </span>
                        </div>
                      </div>
                    </button>

                    {entry.canDelete && (
                      <button
                        type="button"
                        disabled={isDeletingThis}
                        onClick={() => handleDeleteMyDecoration(entry)}
                        aria-label={`Delete ${entry.name}`}
                        title={`Delete ${entry.name}`}
                        className="ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/15 text-rose-300 transition-colors hover:bg-rose-500/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
