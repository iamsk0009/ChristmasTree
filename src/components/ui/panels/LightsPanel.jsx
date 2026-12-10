import { useState } from 'react';
import { ChevronRight, Lightbulb, Lock, Pencil } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import {
  selectLightsConfig,
  selectOrnamentItems,
  setLightsConfig,
} from '../../../features/ornaments/ornamentSlice';
import { selectTopperState } from '../../../features/topper/topperSlice';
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
import { LIGHT_STYLES } from '../../../data/decorationCatalog';

function getPercent(value, min, max) {
  const clamped = Math.min(max, Math.max(min, Number(value) || 0));
  return (((clamped - min) / (max - min)) * 100).toFixed(2);
}

export default function LightsPanel({
  onCollapse,
  sharedTree = null,
  compact = false,
}) {
  const dispatch = useAppDispatch();
  const reduxLights = useAppSelector(selectLightsConfig);
  const personalItems = useAppSelector(selectOrnamentItems);
  const personalTopper = useAppSelector(selectTopperState);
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
  const sharedLighting = sharedTree?.lighting || {};
  const sliderHistory = useSliderHistory(isSharedMode);
  const participantState = isSharedMode
    ? getParticipantContribution(sharedTree, currentUserId)
    : { hasUsedSlot: false, contribution: null, activeDecoration: null };
  const isLightsTaken = isSharedMode && isSingletonActiveOnTree(sharedTree, 'lights');
  const isMyLightsContribution =
    isSharedMode &&
    !participantState.isCompleted &&
    ((participantState.contribution?.status === 'active' &&
      participantState.contribution?.catalogId === 'lights') ||
      (sharedLighting.contributorId === currentUserId && sharedLighting.enabled !== false));
  const lightsTypeCheck = isSharedMode
    ? canParticipantSelectCatalogType({
        tree: sharedTree,
        contributorId: currentUserId,
        catalogId: 'lights',
      })
    : canPersonalSelectCatalogType({
        items: personalItems,
        lights: reduxLights,
        topper: personalTopper,
        catalogId: 'lights',
      });
  const canContributeLights =
    isSharedMode &&
    !participantState.hasUsedSlot &&
    !isLightsTaken &&
    lightsTypeCheck.allowed;
  const canEditLights = !isSharedMode
    ? lightsTypeCheck.allowed || reduxLights.enabled
    : isMyLightsContribution;
  const canInteract = isSharedMode
    ? canContributeLights || isMyLightsContribution
    : canEditLights;
  const isOwner = canInteract;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [draftLights, setDraftLights] = useState({
    enabled: false,
    style: sharedLighting.style || 'warm-white',
    useCustomColor: Boolean(sharedLighting.useCustomColor),
    customColor: sharedLighting.customColor || sharedLighting.color || '#FFF0B8',
    brightness: sharedLighting.brightness ?? 1.15,
    glowIntensity: sharedLighting.glowIntensity ?? 1.4,
    density: sharedLighting.density ?? 0.65,
  });

  const lights = isSharedMode
    ? canContributeLights
      ? { ...draftLights, enabled: Boolean(sharedLighting.enabled) }
      : {
          enabled: sharedLighting.enabled ?? false,
          style: sharedLighting.style || 'warm-white',
          useCustomColor: Boolean(sharedLighting.useCustomColor),
          customColor:
            sharedLighting.customColor || sharedLighting.color || '#FFF0B8',
          brightness: sharedLighting.brightness ?? 1.15,
          glowIntensity: sharedLighting.glowIntensity ?? 1.4,
          density: sharedLighting.density ?? 0.65,
        }
    : reduxLights;

  const updateLights = (patch) => {
    if (isSharedMode) {
      if (canContributeLights) {
        setDraftLights((prev) => ({ ...prev, ...patch }));
        return;
      }
      if (!isMyLightsContribution) return;
      const nextLighting = { ...lights, ...patch, enabled: true };
      const decorationId =
        sharedLighting.decorationId ||
        participantState.activeDecoration?.decorationId ||
        participantState.contribution?.ornamentId;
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
      return;
    }
    dispatch(setLightsConfig(patch));
  };

  const handleContributeLights = async () => {
    if (!canContributeLights || isSubmitting) return;
    setSubmitError('');
    const lightingConfig = { ...draftLights, enabled: true };
    if (useCloudShared) {
      setIsSubmitting(true);
      try {
        await dispatch(
          submitCloudSharedContribution({
            treeId: sharedTree.id,
            decoration: {
              catalogId: 'lights',
              decorationType: 'lights',
              name: 'Fairy Lights',
              contributorId: currentUserId,
              contributorName: currentUserName,
              lightingConfig,
            },
          })
        ).unwrap();
      } catch (err) {
        setSubmitError(
          typeof err === 'string'
            ? err
            : err?.message || 'Could not add lights to this shared tree.'
        );
      } finally {
        setIsSubmitting(false);
      }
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
  };

  const handleRemoveLightsContribution = async () => {
    if (!isMyLightsContribution || isSubmitting) return;
    setSubmitError('');
    const decorationId =
      sharedLighting.decorationId ||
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
            : err?.message || 'Could not remove lights from this shared tree.'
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

  return (
    <div className={compact ? 'space-y-1' : 'space-y-2 p-1'}>
      {!compact && onCollapse && (
        <div className="flex items-center justify-between border-b border-[#F7F3E9]/8 pb-2">
          <div>
            <h2 className="font-editorial text-base font-semibold text-[#F7F3E9]">
              Fairy Lights
            </h2>
            <p className="text-[10px] text-[#8BA399]">
              Configure glow, style &amp; light density.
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

      {!isSharedMode && !lightsTypeCheck.allowed && !reduxLights.enabled && (
        <div
          role="alert"
          className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[10.5px] font-medium text-amber-200"
        >
          {ONE_TYPE_AT_A_TIME_MESSAGE}
        </div>
      )}

      {isSharedMode && !canContributeLights && !isMyLightsContribution && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#D6AD43]/35 bg-[#D6AD43]/10 px-2.5 py-1 text-[10.5px] text-[#F5D78E]">
          <Lock className="h-3 w-3 shrink-0 text-[#D6AD43]" />
          <span className="truncate">
            {participantState.isCompleted
              ? 'Your decoration is completed and locked for this shared tree.'
              : !participantState.hasUsedSlot && !lightsTypeCheck.allowed
                ? ONE_TYPE_AT_A_TIME_MESSAGE
                : participantState.hasUsedSlot
                  ? 'Contribution slot already used on this shared tree.'
                  : 'Tree-wide Lights already added (1/1).'}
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

      {/* Horizontal Light Style Cards + On/Off + Custom Color */}
      <div className="ct-scroll flex items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          disabled={!isOwner || isSubmitting}
          onClick={() => {
            if (!isSharedMode) {
              updateLights({ enabled: !lights.enabled });
              return;
            }
            if (isMyLightsContribution) {
              handleRemoveLightsContribution();
            } else if (canContributeLights) {
              handleContributeLights();
            }
          }}
          aria-pressed={lights.enabled}
          className={`flex h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-[10.5px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
            lights.enabled
              ? 'border-[#D6AD43]/60 bg-[#D6AD43]/18 text-[#F5D78E]'
              : 'border-[#F7F3E9]/14 bg-[#041410]/85 text-[#9EB5AC] hover:border-[#D6AD43]/40'
          }`}
        >
          <Lightbulb
            className={`h-3.5 w-3.5 ${
              lights.enabled ? 'text-[#D6AD43]' : 'text-[#8BA399]'
            }`}
          />
          <span>
            {isSubmitting
              ? lights.enabled
                ? 'Saving...'
                : 'Adding...'
              : lights.enabled
                ? 'On'
                : 'Off'}
          </span>
        </button>

        {LIGHT_STYLES.map((style) => {
          const active = !lights.useCustomColor && lights.style === style.id;
          return (
            <button
              key={style.id}
              type="button"
              disabled={!isOwner}
              onClick={() =>
                updateLights({
                  style: style.id,
                  useCustomColor: false,
                  color: style.colors[0],
                  enabled: true,
                })
              }
              className={`flex h-[42px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border px-2.5 transition-all disabled:opacity-50 ${
                active
                  ? 'border-[#D6AD43] ring-1 ring-[#D6AD43]/60 bg-gradient-to-b from-[#D6AD43]/22 to-[#07241B]/75 text-[#F7F3E9] shadow-[0_4px_12px_rgba(214,173,67,0.22)]'
                  : 'border-white/[0.08] bg-white/[0.04] text-[#C7D6CF] hover:border-[#D6AD43]/45 hover:bg-white/[0.08] hover:text-[#F7F3E9]'
              }`}
            >
              <span className="flex items-center gap-1">
                {style.colors.slice(0, 4).map((hex) => (
                  <span
                    key={hex}
                    className="h-2.5 w-2.5 rounded-full border border-white/30 shadow-[0_0_6px_rgba(255,255,255,0.25)]"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
              <span className="whitespace-nowrap text-[9.5px] font-medium leading-none">
                {style.name}
              </span>
            </button>
          );
        })}

        <label
          title="Custom bulb color"
          className={`relative flex h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[10px] font-medium transition-all ${
            lights.useCustomColor
              ? 'border-[#D6AD43] ring-1 ring-[#D6AD43]/60 bg-[#D6AD43]/15 text-[#F5D78E]'
              : 'border-[#F7F3E9]/14 bg-[#041410]/85 text-[#C7D6CF] hover:border-[#D6AD43]/45'
          } ${!isOwner ? 'pointer-events-none opacity-50' : ''}`}
        >
          <span
            className="h-3.5 w-3.5 rounded-full border border-white/35"
            style={{ backgroundColor: lights.customColor }}
          />
          <Pencil className="h-3 w-3 opacity-75" />
          <input
            type="color"
            disabled={!isOwner}
            value={lights.customColor}
            onChange={(e) =>
              updateLights({
                customColor: e.target.value,
                color: e.target.value,
                useCustomColor: true,
                enabled: true,
              })
            }
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>

      {/* Compact Brightness, Glow & Density Sliders */}
      <div
        className={`grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3 ${
          !isOwner ? 'pointer-events-none opacity-55' : ''
        }`}
      >
        <label className="block">
          <div className="mb-0.5 flex justify-between text-[9.5px] text-[#9EB5AC]">
            <span>Brightness</span>
            <span className="font-mono text-[#F5D78E]">
              {lights.brightness.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0.3"
            max="2.0"
            step="0.05"
            disabled={!isOwner}
            value={lights.brightness}
            style={{ '--pct': `${getPercent(lights.brightness, 0.3, 2.0)}%` }}
            {...sliderHistory}
            onChange={(e) =>
              updateLights({ brightness: Number(e.target.value) })
            }
            className="ct-range w-full"
          />
        </label>

        <label className="block">
          <div className="mb-0.5 flex justify-between text-[9.5px] text-[#9EB5AC]">
            <span>Glow</span>
            <span className="font-mono text-[#F5D78E]">
              {lights.glowIntensity.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0.4"
            max="2.5"
            step="0.05"
            disabled={!isOwner}
            value={lights.glowIntensity}
            style={{
              '--pct': `${getPercent(lights.glowIntensity, 0.4, 2.5)}%`,
            }}
            {...sliderHistory}
            onChange={(e) =>
              updateLights({ glowIntensity: Number(e.target.value) })
            }
            className="ct-range w-full"
          />
        </label>

        <label className="block">
          <div className="mb-0.5 flex justify-between text-[9.5px] text-[#9EB5AC]">
            <span>Density</span>
            <span className="font-mono text-[#F5D78E]">
              {Math.round(lights.density * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.15"
            max="1"
            step="0.05"
            disabled={!isOwner}
            value={lights.density}
            style={{ '--pct': `${getPercent(lights.density, 0.15, 1)}%` }}
            {...sliderHistory}
            onChange={(e) =>
              updateLights({ density: Number(e.target.value) })
            }
            className="ct-range w-full"
          />
        </label>
      </div>
    </div>
  );
}
