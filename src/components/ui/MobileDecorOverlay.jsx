import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Circle,
  Gift,
  Lock,
  Ribbon,
  Snowflake,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectActiveCatalogId,
  selectActiveDecorCategory,
  selectLightsConfig,
  selectOrnamentItems,
  setActiveCatalogId,
  setActiveCategory,
} from '../../features/ornaments/ornamentSlice';
import { selectTopperState } from '../../features/topper/topperSlice';
import { selectCurrentUser } from '../../features/auth/authSlice';
import { SIMULATED_CURRENT_USER } from '../../data/mockSharedTreesData';
import { DECOR_CATEGORIES, ORNAMENT_ITEMS } from '../../data/decorationCatalog';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  getParticipantContribution,
  getPersonalActiveCatalogId,
  getRemainingTypeSlots,
  MAX_ORNAMENTS_PER_TYPE,
  ONE_TYPE_AT_A_TIME_MESSAGE,
} from '../../utils/contributionRules';

const SHAPE_ICONS = {
  bauble: Circle,
  bell: Bell,
  star: Star,
  snowman: Snowflake,
  candycane: Sparkles,
  gift: Gift,
  bow: Ribbon,
};

export default function MobileDecorOverlay({
  mode = 'idle', // 'idle' | 'selecting' | 'placing'
  sharedTree = null,
  onSelectMode,
  onCloseSelection,
  onCancelPlacement,
}) {
  const dispatch = useAppDispatch();
  const activeCategory = useAppSelector(selectActiveDecorCategory);
  const activeCatalogId = useAppSelector(selectActiveCatalogId);
  const personalItems = useAppSelector(selectOrnamentItems);
  const personalLights = useAppSelector(selectLightsConfig);
  const personalTopper = useAppSelector(selectTopperState);
  const authUser = useAppSelector(selectCurrentUser);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;

  const dragStartYRef = useRef(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [typeLockMessage, setTypeLockMessage] = useState('');

  const isSharedMode = Boolean(sharedTree);
  const participantState = isSharedMode
    ? getParticipantContribution(sharedTree, currentUserId)
    : { hasUsedSlot: false, activeCatalogId: null };
  const activeParticipantCatalogId = isSharedMode
    ? participantState.activeCatalogId || null
    : getPersonalActiveCatalogId({
        items: personalItems,
        lights: personalLights,
        topper: personalTopper,
      });

  useEffect(() => {
    if (!activeParticipantCatalogId) {
      setTypeLockMessage('');
    }
  }, [activeParticipantCatalogId]);

  if (mode !== 'selecting' && mode !== 'placing') {
    return null;
  }

  const hasUsedSharedSlot = isSharedMode && participantState.hasUsedSlot;

  const filteredItems =
    activeCategory === 'all'
      ? ORNAMENT_ITEMS
      : ORNAMENT_ITEMS.filter((item) => item.category === activeCategory);

  const selectedItem =
    ORNAMENT_ITEMS.find((item) => item.id === activeCatalogId) || null;

  const handleTouchStart = (e) => {
    e.stopPropagation();
    if (e.touches?.length === 1) {
      dragStartYRef.current = e.touches[0].clientY;
      setDragOffsetY(0);
    }
  };

  const handleTouchMove = (e) => {
    e.stopPropagation();
    if (dragStartYRef.current === null || !e.touches?.length) return;
    const deltaY = e.touches[0].clientY - dragStartYRef.current;
    setDragOffsetY(Math.max(0, Math.min(80, deltaY)));
  };

  const handleTouchEnd = (e) => {
    e.stopPropagation();
    if (dragStartYRef.current === null) return;
    const delta = dragOffsetY;
    dragStartYRef.current = null;
    setDragOffsetY(0);
    if (delta > 32) {
      onCloseSelection?.();
    }
  };

  if (mode === 'placing' && selectedItem) {
    const SelectedIcon = SHAPE_ICONS[selectedItem.shape] || Sparkles;
    return (
      <div
        onTouchStart={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="lg:hidden pointer-events-auto absolute inset-x-0 bottom-0 z-30 border-t border-[#D6AD43]/35 bg-[#071C16]/96 px-3.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-14px_36px_rgba(0,0,0,0.65)] backdrop-blur-2xl transition-all duration-200 ease-out"
        role="region"
        aria-label="Selected decoration placement bar"
      >
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectMode?.('selecting')}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-[#D6AD43]/25 bg-[#0B291F]/80 px-2.5 py-2 text-left transition-colors active:scale-[0.99]"
            aria-label={`Change selected decoration (${selectedItem.name})`}
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 shadow-inner"
              style={{
                backgroundColor: `${selectedItem.defaultColor}22`,
                borderColor: `${selectedItem.defaultColor}88`,
              }}
            >
              <SelectedIcon
                className="h-5 w-5"
                style={{ color: selectedItem.defaultColor }}
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#F7F3E9]">
                {selectedItem.name}
              </p>
              <p className="truncate text-[11px] text-[#D6AD43]">
                Tap on the tree to place
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              dispatch(setActiveCatalogId(null));
              onCancelPlacement?.();
            }}
            className="min-h-[42px] shrink-0 rounded-full border border-[#F7F3E9]/20 bg-[#0B291F] px-4 py-2 text-xs font-semibold text-[#F7F3E9] transition-colors hover:border-rose-400/50 hover:text-rose-200 active:scale-[0.98]"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-label="Decorate selection panel"
      onTouchStart={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={
        dragOffsetY > 0
          ? { transform: `translateY(${dragOffsetY * 0.45}px)` }
          : undefined
      }
      className="lg:hidden pointer-events-auto absolute inset-x-0 bottom-0 z-30 flex max-h-[34dvh] flex-col rounded-t-3xl border-t border-[#D6AD43]/35 bg-[#071C16]/96 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-18px_44px_rgba(0,0,0,0.68)] backdrop-blur-2xl transition-transform duration-250 ease-out"
    >
      {/* Drag Handle & Header */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="shrink-0 touch-none select-none px-3.5 pt-2 pb-1.5"
      >
        <div className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-[#D6AD43]/50" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D6AD43]/35 bg-[#0B291F]">
              <Sparkles className="h-3.5 w-3.5 text-[#D6AD43]" />
            </span>
            <h2 className="font-editorial text-base font-semibold text-[#F7F3E9]">
              Decorate
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onCloseSelection?.()}
            aria-label="Close decoration selection panel"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#0B291F]/80 text-[#8BA399] transition-colors hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Category Selector */}
      <div className="ct-scroll flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#F7F3E9]/8 px-3.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {DECOR_CATEGORIES.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => dispatch(setActiveCategory(cat.id))}
              className={`min-h-[32px] shrink-0 rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-[#D6AD43] text-[#061812] font-semibold'
                  : 'border border-[#F7F3E9]/12 bg-[#0B291F]/85 text-[#8BA399] hover:text-[#F7F3E9]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Compact Responsive Grid (2-col on 360px, 3-col on 390px+) */}
      <div className="ct-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3.5 py-2 touch-pan-y">
        {hasUsedSharedSlot && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-[#D6AD43]/30 bg-[#D6AD43]/10 px-2.5 py-1.5 text-[11px] text-[#F5D78E]">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
            <span>Your decoration is complete! Your contributions are now locked.</span>
          </div>
        )}
        {!hasUsedSharedSlot && typeLockMessage && (
          <div
            role="alert"
            className="mb-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-200"
          >
            {typeLockMessage}
          </div>
        )}

        <div className="grid grid-cols-2 min-[390px]:grid-cols-3 gap-2">
          {filteredItems.map((item) => {
            const active = activeCatalogId === item.id;
            const ItemIcon = SHAPE_ICONS[item.shape] || Sparkles;
            const remaining = isSharedMode
              ? getRemainingTypeSlots(sharedTree?.decorations || [], item.id, sharedTree)
              : getRemainingTypeSlots(personalItems, item.id);
            const lockedByActiveType = Boolean(
              activeParticipantCatalogId && activeParticipantCatalogId !== item.id
            );
            const disabled =
              (isSharedMode && hasUsedSharedSlot) || remaining <= 0;

            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                aria-disabled={disabled || lockedByActiveType}
                title={lockedByActiveType ? ONE_TYPE_AT_A_TIME_MESSAGE : undefined}
                onClick={() => {
                  if (disabled) return;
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
                  dispatch(setActiveCatalogId(item.id));
                  onSelectMode?.('placing');
                }}
                className={`flex min-h-[52px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all disabled:cursor-not-allowed disabled:opacity-45 active:scale-[0.98] ${
                  lockedByActiveType
                    ? 'cursor-not-allowed border-[#F7F3E9]/10 bg-[#0B291F]/60 opacity-45'
                    : active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/16 shadow-[0_0_12px_rgba(214,173,67,0.22)]'
                    : 'border-[#F7F3E9]/10 bg-[#0B291F]/80 hover:border-[#D6AD43]/40'
                }`}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15"
                  style={{ backgroundColor: `${item.defaultColor}22` }}
                >
                  <ItemIcon
                    className="h-4 w-4"
                    style={{ color: item.defaultColor }}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium leading-tight text-[#F7F3E9]">
                    {item.name}
                  </p>
                  {isSharedMode && (
                    <p className="mt-0.5 text-[9.5px] text-[#8BA399]">
                      {remaining}/{MAX_ORNAMENTS_PER_TYPE} left
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
