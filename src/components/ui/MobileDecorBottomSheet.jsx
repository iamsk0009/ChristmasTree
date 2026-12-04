import { useEffect, useState } from 'react';
import {
  Bell,
  ChevronUp,
  Circle,
  Gift,
  Heart,
  Lightbulb,
  Palette,
  Power,
  Ribbon,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Star,
  TreePine,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  selectActiveCatalogId,
  selectActiveDecorCategory,
  selectLightsConfig,
  selectOrnamentItems,
  setActiveCatalogId,
  setLightsConfig,
} from '../../features/ornaments/ornamentSlice';
import {
  selectActiveSection,
  selectThemePreset,
  setActiveSection,
} from '../../features/configurator/configuratorSlice';
import {
  applyTreeStylePreset,
  selectTreeStyleId,
  TREE_STYLE_PRESETS,
} from '../../features/tree/treeSlice';
import {
  selectEnvironmentPreset,
  setEnvironmentPreset,
} from '../../features/environment/environmentSlice';
import {
  selectTopperState,
  setTopperType,
} from '../../features/topper/topperSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../features/auth/authSlice';
import {
  addGroupContribution,
  submitCloudSharedContribution,
  updateCloudSharedContribution,
  updateOwnContribution,
} from '../../features/savedTrees/savedTreesSlice';
import { isFirebaseConfigured } from '../../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../../data/mockSharedTreesData';
import { useSharedTreeOwnerConfig } from '../../hooks/useSharedTreeOwnerConfig';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  getParticipantContribution,
  getPersonalActiveCatalogId,
  getRemainingTypeSlots,
  isSingletonActiveOnTree,
  MAX_ORNAMENTS_PER_TYPE,
  ONE_TYPE_AT_A_TIME_MESSAGE,
} from '../../utils/contributionRules';
import {
  GIFT_ITEMS,
  LIGHT_STYLES,
  ORNAMENT_ITEMS,
  TOPPER_OPTIONS,
} from '../../data/decorationCatalog';
import { THEME_OPTIONS } from '../../data/selectionCatalog';

const SHAPE_ICONS = {
  bauble: Circle,
  bell: Bell,
  star: Star,
  snowman: Snowflake,
  candycane: Sparkles,
  gift: Gift,
  bow: Ribbon,
};

const SECTION_META = {
  tree: { title: 'Tree Studio', Icon: TreePine },
  themes: { title: 'Themes', Icon: Palette },
  environment: { title: 'Themes', Icon: Palette },
  decorate: { title: 'Ornaments', Icon: Sparkles },
  lights: { title: 'Lights', Icon: Lightbulb },
  topper: { title: 'Topper', Icon: Star },
  gifts: { title: 'Gifts', Icon: Gift },
  ornaments: { title: 'Gifts', Icon: Gift },
  wishes: { title: 'Wishes', Icon: Heart },
};

export default function MobileDecorBottomSheet({
  onOpenCustomize,
  onOpenDecoratePanel = null,
  sharedTree = null,
}) {
  const dispatch = useAppDispatch();
  const activeSection = useAppSelector(selectActiveSection);
  const activeCategory = useAppSelector(selectActiveDecorCategory);
  const activeCatalogId = useAppSelector(selectActiveCatalogId);

  const reduxStyleId = useAppSelector(selectTreeStyleId);
  const reduxThemePreset = useAppSelector(selectEnvironmentPreset);
  const reduxLights = useAppSelector(selectLightsConfig);
  const reduxTopper = useAppSelector(selectTopperState);
  const personalItems = useAppSelector(selectOrnamentItems);

  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;
  const currentUserName = authUser?.name || SIMULATED_CURRENT_USER.name;
  const useCloudShared = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreviewSession
  );

  const { isSharedMode, isOwner, updateSharedConfig } =
    useSharedTreeOwnerConfig(sharedTree);

  const participantState = isSharedMode
    ? getParticipantContribution(sharedTree, currentUserId)
    : { hasUsedSlot: false, contribution: null, activeDecoration: null, activeCatalogId: null };
  const hasUsedSharedSlot = isSharedMode && participantState.hasUsedSlot;
  const activeParticipantCatalogId = isSharedMode
    ? participantState.activeCatalogId || null
    : getPersonalActiveCatalogId({
        items: personalItems,
        lights: reduxLights,
        topper: reduxTopper,
      });
  const [typeLockMessage, setTypeLockMessage] = useState('');

  useEffect(() => {
    if (!activeParticipantCatalogId) {
      setTypeLockMessage('');
    }
  }, [activeParticipantCatalogId]);
  const isLightsTaken = isSharedMode && isSingletonActiveOnTree(sharedTree, 'lights');
  const isMyLightsContribution =
    isSharedMode &&
    ((participantState.contribution?.status === 'active' &&
      participantState.contribution?.catalogId === 'lights') ||
      (sharedTree?.lighting?.contributorId === currentUserId &&
        sharedTree?.lighting?.enabled !== false));
  const isTopperTaken = isSharedMode && isSingletonActiveOnTree(sharedTree, 'topper');
  const isMyTopperContribution =
    isSharedMode &&
    ((participantState.contribution?.status === 'active' &&
      participantState.contribution?.catalogId === 'topper') ||
      (sharedTree?.topper?.contributorId === currentUserId &&
        sharedTree?.topper?.type &&
        sharedTree?.topper?.type !== 'none'));

  const styleId = isSharedMode
    ? sharedTree?.treeConfiguration?.styleId || 'classic'
    : reduxStyleId;
  const themeId = isSharedMode
    ? sharedTree?.themeId || 'classic-red'
    : reduxThemePreset;
  const lights = isSharedMode
    ? {
        enabled: sharedTree?.lighting?.enabled ?? true,
        style: sharedTree?.lighting?.style || 'warm-gold',
      }
    : reduxLights;
  const topperType = isSharedMode
    ? sharedTree?.topper?.type || 'golden-star'
    : reduxTopper?.type || 'golden-star';

  const meta = SECTION_META[activeSection] || SECTION_META.tree;
  const HeaderIcon = meta.Icon;

  const isGiftsMode =
    activeSection === 'gifts' || activeSection === 'ornaments';
  const isDecorMode = activeSection === 'decorate';

  const visibleDecorItems = isGiftsMode
    ? GIFT_ITEMS
    : activeCategory === 'all'
      ? ORNAMENT_ITEMS
      : ORNAMENT_ITEMS.filter((d) => d.category === activeCategory);

  const activeDecorItem =
    (isGiftsMode ? GIFT_ITEMS : ORNAMENT_ITEMS).find(
      (item) => item.id === activeCatalogId
    ) || (isGiftsMode ? GIFT_ITEMS[0] : ORNAMENT_ITEMS[0]);

  const activeTheme =
    THEME_OPTIONS.find((t) => t.id === themeId) || THEME_OPTIONS[0];
  const activeLightStyle =
    LIGHT_STYLES.find((l) => l.id === lights.style) || LIGHT_STYLES[0];
  const activeTopper =
    TOPPER_OPTIONS.find((t) => t.id === topperType) || TOPPER_OPTIONS[0];
  const activeTreePreset =
    TREE_STYLE_PRESETS[styleId] || TREE_STYLE_PRESETS.classic;

  const getSubtitle = () => {
    if (activeSection === 'tree') {
      return `${activeTreePreset?.label || 'Classic'} preset · Tap Customize for all`;
    }
    if (activeSection === 'themes' || activeSection === 'environment') {
      return `${activeTheme?.name || 'Classic Red'} · Tap to switch`;
    }
    if (activeSection === 'lights') {
      return lights.enabled
        ? `${activeLightStyle?.name || 'Warm White'} · On`
        : 'Lights Off · Tap to enable';
    }
    if (activeSection === 'topper') {
      return `${activeTopper?.name || 'Golden Star'} · Tap to switch`;
    }
    if (isGiftsMode) {
      return `${activeDecorItem?.name || 'Gift'} · Tap ground to place`;
    }
    if (isDecorMode) {
      return `${activeDecorItem?.name || 'Ornament'} · Tap tree to place`;
    }
    if (activeSection === 'wishes') {
      return 'Holiday wishes & ornament notes';
    }
    return 'Tap Customize to edit';
  };

  return (
    <div
      className="lg:hidden pointer-events-auto relative z-30 shrink-0 rounded-t-3xl border-t border-[#D6AD43]/30 bg-[#071C16]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-16px_44px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
      aria-label={`${meta.title} quick controls`}
    >
      {/* Drag / Expand Handle */}
      <div className="flex justify-center pt-2 pb-1">
        <button
          type="button"
          onClick={onOpenCustomize}
          aria-label={`Open ${meta.title} drawer`}
          className="flex h-5 w-16 items-center justify-center rounded-full"
        >
          <span className="h-1 w-10 rounded-full bg-[#D6AD43]/45" />
        </button>
      </div>

      {/* Contextual Peek Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 pb-2">
        <button
          type="button"
          onClick={() =>
            activeSection === 'decorate' && onOpenDecoratePanel
              ? onOpenDecoratePanel()
              : onOpenCustomize()
          }
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D6AD43]/35 bg-[#0B291F]">
            <HeaderIcon className="h-4 w-4 text-[#D6AD43]" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11.5px] font-semibold text-[#F7F3E9]">
                {meta.title}
              </span>
            </div>
            <p className="truncate text-[10px] text-[#8BA399]">
              {getSubtitle()}
            </p>
          </div>
          <span className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/25 bg-[#0B291F] text-[#D6AD43]">
            <ChevronUp className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCustomize}
          aria-label={`Customize ${meta.title}`}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#D6AD43]/35 bg-[#0B291F] px-3 text-[11px] font-medium text-[#F7F3E9] transition-colors hover:border-[#D6AD43]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#D6AD43]" />
          <span>Customize</span>
        </button>
      </div>

      {typeLockMessage && (
        <div
          role="alert"
          className="mx-3.5 mb-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-medium text-amber-200"
        >
          {typeLockMessage}
        </div>
      )}

      {/* Dynamic Quick-Action Strip */}
      <div className="ct-scroll flex items-center gap-2 overflow-x-auto px-3.5 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {activeSection === 'tree' &&
          Object.entries(TREE_STYLE_PRESETS).map(([id, preset]) => {
            const active = styleId === id;
            return (
              <button
                key={id}
                type="button"
                disabled={isSharedMode && !isOwner}
                onClick={() =>
                  isSharedMode
                    ? updateSharedConfig({
                        treeConfiguration: {
                          ...(sharedTree?.treeConfiguration || {}),
                          styleId: id,
                          foliageColor: preset.color,
                          colorModified: id !== 'classic-tree',
                          frostAmount: preset.frostAmount,
                          scale:
                            preset.scale ??
                            sharedTree?.treeConfiguration?.scale ??
                            1,
                          widthScale: preset.widthScale,
                        },
                      })
                    : dispatch(applyTreeStylePreset(id))
                }
                className={`flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all disabled:opacity-50 ${
                  active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/18 text-[#F7F3E9]'
                    : 'border-[#F7F3E9]/10 bg-[#0B291F]/80 text-[#8BA399]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/25"
                  style={{ backgroundColor: preset.color }}
                />
                <span className="whitespace-nowrap">{preset.label}</span>
              </button>
            );
          })}

        {(activeSection === 'themes' || activeSection === 'environment') &&
          THEME_OPTIONS.map((theme) => {
            const active = themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                disabled={isSharedMode && !isOwner}
                onClick={() => {
                  if (isSharedMode) {
                    if (!isOwner) return;
                    updateSharedConfig({
                      themeId: theme.id,
                      themeLabel: theme.name,
                    });
                    return;
                  }
                  dispatch(setEnvironmentPreset(theme.id));
                  dispatch(
                    selectThemePreset({
                      id: theme.id,
                      name: theme.name,
                      colors: theme.colors,
                    })
                  );
                }}
                className={`flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all disabled:opacity-50 ${
                  active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/18 text-[#F7F3E9]'
                    : 'border-[#F7F3E9]/10 bg-[#0B291F]/80 text-[#8BA399]'
                }`}
              >
                <span className="h-5 w-5 shrink-0 overflow-hidden rounded-full border border-white/25">
                  {theme.previewImage ? (
                    <img
                      src={theme.previewImage}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span
                      className="block h-full w-full"
                      style={{
                        backgroundColor: theme.colors?.[0] || '#D6AD43',
                      }}
                    />
                  )}
                </span>
                <span className="whitespace-nowrap">{theme.name}</span>
              </button>
            );
          })}

        {(isDecorMode || isGiftsMode) &&
          visibleDecorItems.map((item) => {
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
                  const selectionCheck = isSharedMode
                    ? canParticipantSelectCatalogType({
                        tree: sharedTree,
                        contributorId: currentUserId,
                        catalogId: item.id,
                      })
                    : canPersonalSelectCatalogType({
                        items: personalItems,
                        lights,
                        topper: reduxTopper,
                        catalogId: item.id,
                      });
                  if (!selectionCheck.allowed) {
                    setTypeLockMessage(selectionCheck.reason);
                    return;
                  }
                  setTypeLockMessage('');
                  dispatch(setActiveCatalogId(item.id));
                  dispatch(setActiveSection(isGiftsMode ? 'gifts' : 'decorate'));
                }}
                className={`flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                  lockedByActiveType
                    ? 'cursor-not-allowed border-[#F7F3E9]/10 bg-[#0B291F]/60 text-[#8BA399] opacity-45'
                    : active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/18 text-[#F7F3E9] shadow-[0_0_12px_rgba(214,173,67,0.2)]'
                    : 'border-[#F7F3E9]/10 bg-[#0B291F]/80 text-[#8BA399]'
                }`}
              >
                <ItemIcon
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: item.defaultColor }}
                />
                <span className="whitespace-nowrap">{item.name}</span>
                {isSharedMode && (
                  <span className="text-[9.5px] opacity-80">
                    {remaining}/{MAX_ORNAMENTS_PER_TYPE}
                  </span>
                )}
              </button>
            );
          })}

        {activeSection === 'lights' && (
          <>
            <button
              type="button"
              disabled={isSharedMode && !isMyLightsContribution && (hasUsedSharedSlot || isLightsTaken)}
              onClick={() => {
                if (!isSharedMode) {
                  dispatch(setLightsConfig({ enabled: !lights.enabled }));
                  return;
                }
                if (!isLightsTaken && !hasUsedSharedSlot) {
                  const lightingConfig = {
                    enabled: true,
                    style: lights.style || 'warm-white',
                    useCustomColor: false,
                    customColor: '#FFF0B8',
                    brightness: 1.15,
                    glowIntensity: 1.4,
                    density: 0.65,
                  };
                  if (useCloudShared) {
                    dispatch(
                      submitCloudSharedContribution({
                        treeId: sharedTree.id,
                        decoration: {
                          catalogId: 'lights',
                          decorationType: 'lights',
                          name: 'Fairy Lights',
                          lightingConfig,
                        },
                      })
                    );
                  } else {
                    dispatch(
                      addGroupContribution({
                        sharedTreeId: sharedTree.sharedTreeId,
                        decoration: {
                          decorationId: `lights-${Date.now()}`,
                          contributorId: currentUserId,
                          contributorName: currentUserName,
                          catalogId: 'lights',
                          decorationType: 'lights',
                          name: 'Fairy Lights',
                          lightingConfig,
                        },
                      })
                    );
                  }
                } else {
                  onOpenCustomize?.();
                }
              }}
              className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all disabled:opacity-45 ${
                lights.enabled
                  ? 'border-[#D6AD43] bg-[#D6AD43] text-[#071C16] font-semibold'
                  : 'border-[#F7F3E9]/15 bg-[#0B291F] text-[#8BA399]'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              <span>
                {isSharedMode
                  ? isLightsTaken
                    ? isMyLightsContribution
                      ? 'Your Lights (Active)'
                      : 'Lights Added (0/1)'
                    : hasUsedSharedSlot
                      ? 'Slot Used'
                      : 'Add Lights (1/1)'
                  : lights.enabled
                    ? 'Lights On'
                    : 'Lights Off'}
              </span>
            </button>
            {LIGHT_STYLES.map((style) => {
              const active = lights.style === style.id;
              const disabled = isSharedMode && !isMyLightsContribution;
              return (
                <button
                  key={style.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (!isSharedMode) {
                      dispatch(setLightsConfig({ style: style.id, enabled: true }));
                      return;
                    }
                    if (!isMyLightsContribution) return;
                    const decorationId =
                      sharedTree?.lighting?.decorationId ||
                      participantState.activeDecoration?.decorationId ||
                      participantState.contribution?.ornamentId;
                    const nextLighting = {
                      ...(sharedTree?.lighting || {}),
                      style: style.id,
                      enabled: true,
                    };
                    if (useCloudShared) {
                      dispatch(
                        updateCloudSharedContribution({
                          treeId: sharedTree.id,
                          decorationId,
                          contributorId: currentUserId,
                          updates: { lightingConfig: nextLighting },
                        })
                      );
                    } else {
                      dispatch(
                        updateOwnContribution({
                          sharedTreeId: sharedTree.sharedTreeId,
                          decorationId,
                          contributorId: currentUserId,
                          updates: { lightingConfig: nextLighting },
                        })
                      );
                    }
                  }}
                  className={`flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all disabled:opacity-45 ${
                    active
                      ? 'border-[#D6AD43] bg-[#D6AD43]/18 text-[#F7F3E9]'
                      : 'border-[#F7F3E9]/10 bg-[#0B291F]/80 text-[#8BA399]'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/25"
                    style={{ backgroundColor: style.swatch }}
                  />
                  <span className="whitespace-nowrap">{style.name}</span>
                </button>
              );
            })}
          </>
        )}

        {activeSection === 'topper' &&
          TOPPER_OPTIONS.filter((opt) => !isSharedMode || opt.id !== 'none').map((option) => {
            const active = topperType === option.id;
            const canSelectTopper =
              !isSharedMode ||
              isMyTopperContribution ||
              (!hasUsedSharedSlot && !isTopperTaken);
            return (
              <button
                key={option.id}
                type="button"
                disabled={!canSelectTopper}
                onClick={() => {
                  if (!isSharedMode) {
                    dispatch(setTopperType(option.id));
                    return;
                  }
                  if (!isTopperTaken && !hasUsedSharedSlot) {
                    const topperConfig = {
                      type: option.id,
                      color: option.defaultColor || '#FACC15',
                      scale: 1,
                      rotationY: 0,
                      glowIntensity: 1.2,
                    };
                    if (useCloudShared) {
                      dispatch(
                        submitCloudSharedContribution({
                          treeId: sharedTree.id,
                          decoration: {
                            catalogId: 'topper',
                            decorationType: 'topper',
                            name: option.name,
                            color: topperConfig.color,
                            topperConfig,
                          },
                        })
                      );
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
                            name: option.name,
                            color: topperConfig.color,
                            topperConfig,
                          },
                        })
                      );
                    }
                    return;
                  }
                  if (isMyTopperContribution) {
                    const decorationId =
                      sharedTree?.topper?.decorationId ||
                      participantState.activeDecoration?.decorationId ||
                      participantState.contribution?.ornamentId;
                    const nextTopper = {
                      ...(sharedTree?.topper || {}),
                      type: option.id,
                      color: option.defaultColor || sharedTree?.topper?.color || '#FACC15',
                    };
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
                  }
                }}
                className={`flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all disabled:opacity-45 ${
                  active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/18 text-[#F7F3E9]'
                    : 'border-[#F7F3E9]/10 bg-[#0B291F]/80 text-[#8BA399]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/25"
                  style={{ backgroundColor: option.defaultColor }}
                />
                <span className="whitespace-nowrap">{option.name}</span>
              </button>
            );
          })}

        {activeSection === 'wishes' && (
          <button
            type="button"
            onClick={onOpenCustomize}
            className="flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border border-[#D6AD43]/50 bg-[#D6AD43]/15 px-3.5 py-1.5 text-[11px] font-medium text-[#F5D78E]"
          >
            <Heart className="h-3.5 w-3.5 text-[#D6AD43]" />
            <span>View &amp; Add Holiday Wishes</span>
          </button>
        )}

        {!['tree', 'themes', 'environment', 'decorate', 'gifts', 'ornaments', 'lights', 'topper', 'wishes'].includes(activeSection) && (
          <button
            type="button"
            onClick={onOpenCustomize}
            className="flex min-h-[38px] shrink-0 items-center gap-2 rounded-full border border-[#D6AD43]/40 bg-[#0B291F] px-3.5 py-1.5 text-[11px] font-medium text-[#F5D78E]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#D6AD43]" />
            <span>Open {meta.title}</span>
          </button>
        )}
      </div>
    </div>
  );
}
