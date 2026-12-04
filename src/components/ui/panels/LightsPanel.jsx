import { useState } from 'react';
import { ChevronRight, Lightbulb, Lock, Pencil, Sparkles, Trash2 } from 'lucide-react';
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

export default function LightsPanel({ onCollapse, sharedTree = null }) {
  const dispatch = useAppDispatch();
  const reduxLights = useAppSelector(selectLightsConfig);
  const personalItems = useAppSelector(selectOrnamentItems);
  const personalTopper = useAppSelector(selectTopperState);
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;
  const currentUserName = authUser?.name || SIMULATED_CURRENT_USER.name;
  const useCloudShared = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreviewSession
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

  const [draftLights, setDraftLights] = useState({
    enabled: true,
    style: sharedLighting.style || 'warm-white',
    useCustomColor: Boolean(sharedLighting.useCustomColor),
    customColor: sharedLighting.customColor || sharedLighting.color || '#FFF0B8',
    brightness: sharedLighting.brightness ?? 1.15,
    glowIntensity: sharedLighting.glowIntensity ?? 1.4,
    density: sharedLighting.density ?? 0.65,
  });

  const lights = isSharedMode
    ? canContributeLights
      ? draftLights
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

  const handleContributeLights = () => {
    if (!canContributeLights) return;
    const lightingConfig = { ...draftLights, enabled: true };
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
  };

  const handleRemoveLightsContribution = () => {
    if (!isMyLightsContribution) return;
    const decorationId =
      sharedLighting.decorationId ||
      participantState.activeDecoration?.decorationId ||
      participantState.contribution?.ornamentId;
    if (useCloudShared) {
      dispatch(
        removeCloudSharedContribution({
          treeId: sharedTree.id,
          decorationId,
          contributorId: currentUserId,
        })
      );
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
    <div className="p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-2 border-b border-[#F7F3E9]/8 pb-3">
        <div>
          <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
            Fairy Lights
          </h2>
          <p className="mt-0.5 text-[10.5px] text-[#8BA399]">
            Configure glow, style &amp; light density.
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

      {!isSharedMode && !lightsTypeCheck.allowed && !reduxLights.enabled && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] font-medium text-amber-200"
        >
          {ONE_TYPE_AT_A_TIME_MESSAGE}
        </div>
      )}

      {isSharedMode && (
        <div className="mb-3 space-y-2">
          <div className="flex items-center justify-between rounded-xl border border-[#D6AD43]/25 bg-[#051816]/85 px-3 py-2 text-[11px]">
            <span className="font-medium text-[#F7F3E9]">Tree-wide Lights</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isLightsTaken
                  ? 'border border-amber-400/30 bg-amber-500/15 text-amber-200'
                  : 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {isLightsTaken ? 'Already added (0/1)' : 'Available (1/1)'}
            </span>
          </div>
          {!participantState.hasUsedSlot &&
            !isMyLightsContribution &&
            !lightsTypeCheck.allowed && (
              <div
                role="alert"
                className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] font-medium text-amber-200"
              >
                {ONE_TYPE_AT_A_TIME_MESSAGE}
              </div>
            )}

          {!canContributeLights && !isMyLightsContribution && (
            <div className="flex items-start gap-2 rounded-xl border border-[#D6AD43]/35 bg-[#D6AD43]/10 p-2.5 text-[11px] text-[#F5D78E]">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
              <p className="text-[10.5px]">
                {participantState.hasUsedSlot
                  ? 'You have already used your 1 contribution slot on this shared tree. Deleting a decoration does not restore it.'
                  : 'Lights have already been added to this shared tree (limit: 1 per tree).'}
              </p>
            </div>
          )}
        </div>
      )}

      <div className={!isOwner ? 'pointer-events-none opacity-55' : ''}>
      {/* Enable / Disable Toggle */}
      <button
        type="button"
        disabled={!isOwner}
        onClick={() => updateLights({ enabled: !lights.enabled })}
        aria-pressed={lights.enabled}
        className={`mb-4 flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all ${
          lights.enabled
            ? 'border-[#D6AD43]/40 bg-[#D6AD43]/12 text-[#F7F3E9]'
            : 'border-[#F7F3E9]/10 text-[#8BA399]'
        }`}
      >
        <span className="flex items-center gap-2 text-xs font-medium">
          <Lightbulb
            className={`h-4 w-4 ${
              lights.enabled ? 'text-[#D6AD43]' : 'text-current'
            }`}
          />
          {lights.enabled ? 'Lights On' : 'Lights Off'}
        </span>
        <div
          className={`relative h-4.5 w-8 rounded-full transition-colors ${
            lights.enabled ? 'bg-[#D6AD43]' : 'bg-[#F7F3E9]/15'
          }`}
        >
          <div
            className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-[#071C16] transition-transform ${
              lights.enabled ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </div>
      </button>

      {/* 5 Light Styles */}
      <div className="mb-4">
        <span className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] uppercase text-[#D6AD43]">
          <Sparkles className="h-3.5 w-3.5" />
          Lighting Style
        </span>
        <div className="space-y-1.5">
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
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all ${
                  active
                    ? 'border-[#D6AD43] bg-[#D6AD43]/15 text-[#F7F3E9]'
                    : 'border-[#F7F3E9]/10 bg-[#051816]/80 text-[#8BA399] hover:border-[#D6AD43]/40 hover:text-[#F7F3E9]'
                }`}
              >
                <span>{style.name}</span>
                <span className="flex items-center gap-1">
                  {style.colors.slice(0, 3).map((hex) => (
                    <span
                      key={hex}
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Light Color */}
      <div className="mb-4 flex items-center justify-between rounded-xl border border-[#F7F3E9]/10 bg-[#051816]/75 px-3 py-2">
        <span className="text-[11px] text-[#8BA399]">Custom Bulb Color</span>
        <label className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-[#0B291F]">
          <Pencil className="h-3 w-3 text-[#F7F3E9]/70" />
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

      {/* Brightness, Glow, Density */}
      <div className="space-y-3">
        <label className="block">
          <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
            <span>Brightness</span>
            <span className="font-mono text-[#F7F3E9]">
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
          <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
            <span>Glow Intensity</span>
            <span className="font-mono text-[#F7F3E9]">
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
          <div className="mb-1 flex justify-between text-[10px] text-[#8BA399]">
            <span>Light Density</span>
            <span className="font-mono text-[#F7F3E9]">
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

      {isSharedMode && canContributeLights && (
        <button
          type="button"
          onClick={handleContributeLights}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] py-2.5 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Contribute Fairy Lights (Uses 1/1 Slot)</span>
        </button>
      )}

      {isSharedMode && isMyLightsContribution && (
        <button
          type="button"
          onClick={handleRemoveLightsContribution}
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Remove My Lights (Slot stays used)</span>
        </button>
      )}
    </div>
  );
}
