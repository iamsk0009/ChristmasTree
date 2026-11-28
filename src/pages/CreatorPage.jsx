import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import {
  ArrowLeft,
  ChevronLeft,
  Eye,
  Globe,
  Lock,
  Redo2,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  selectColorModified,
  selectFrostAmount,
  selectTreeColor,
  selectTreeScale,
  selectTreeStyleId,
  selectTreeWidthScale,
  selectTrunkColor,
} from '../features/tree/treeSlice';
import {
  selectActiveCatalogId,
  selectLightsConfig,
  selectOrnamentItems,
} from '../features/ornaments/ornamentSlice';
import {
  redoPersonal,
  selectCanRedoPersonal,
  selectCanUndoPersonal,
  undoPersonal,
} from '../features/history/personalHistory';
import { DECORATION_ITEMS } from '../data/decorationCatalog';
import { selectTopperState } from '../features/topper/topperSlice';
import {
  addGroupContribution,
  clearActiveSharedTree,
  clearRuleMessage,
  selectActiveSharedTreeId,
  selectSavedTrees,
  selectSavedTreesRuleMessage,
  setActiveSharedTree,
} from '../features/savedTrees/savedTreesSlice';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';
import { selectActiveSection, setActiveSection } from '../features/configurator/configuratorSlice';
import ChristmasScene from '../components/canvas/ChristmasScene';
import LoadingScreen from '../components/ui/LoadingScreen';
import TopNav from '../components/ui/TopNav';
import LeftSidebar from '../components/ui/LeftSidebar';
import CustomizationPanel from '../components/ui/CustomizationPanel';
import BottomDecorBar from '../components/ui/BottomDecorBar';
import ShareTreePanel from '../components/shared/ShareTreePanel';
import ARLaunchButton from '../features/ar-studio/components/ARLaunchButton';

const DECOR_SECTIONS = new Set(['decorate', 'gifts', 'ornaments', 'lights']);

export default function CreatorPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlSharedTreeId = searchParams.get('sharedTreeId');

  const activeSection = useAppSelector(selectActiveSection);
  const canUndoPersonal = useAppSelector(selectCanUndoPersonal);
  const canRedoPersonal = useAppSelector(selectCanRedoPersonal);

  const savedTrees = useAppSelector(selectSavedTrees);
  const activeSharedTreeId = useAppSelector(selectActiveSharedTreeId);
  const activeCatalogId = useAppSelector(selectActiveCatalogId);
  const armedCatalogItem = useMemo(
    () => DECORATION_ITEMS.find((d) => d.id === activeCatalogId) || null,
    [activeCatalogId]
  );
  const isPlacementArmed =
    (activeSection === 'decorate' ||
      activeSection === 'gifts' ||
      activeSection === 'ornaments') &&
    Boolean(armedCatalogItem);
  const ruleMessage = useAppSelector(selectSavedTreesRuleMessage);
  const [selectedSharedDecorationId, setSelectedSharedDecorationId] = useState(null);
  const [placementFeedback, setPlacementFeedback] = useState('');
  const feedbackTimerRef = useRef(null);

  const handlePlacementRejected = (reason) => {
    if (!reason) return;
    setPlacementFeedback(reason);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setPlacementFeedback('');
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (urlSharedTreeId) {
      dispatch(setActiveSharedTree(urlSharedTreeId));
    } else {
      dispatch(clearActiveSharedTree());
    }
    setSelectedSharedDecorationId(null);
  }, [urlSharedTreeId, dispatch]);

  const effectiveSharedId = urlSharedTreeId || activeSharedTreeId;

  // Current workspace tree state for unlinked preview
  const treeStyleId = useAppSelector(selectTreeStyleId);
  const treeColor = useAppSelector(selectTreeColor);
  const colorModified = useAppSelector(selectColorModified);
  const trunkColor = useAppSelector(selectTrunkColor);
  const treeScale = useAppSelector(selectTreeScale);
  const widthScale = useAppSelector(selectTreeWidthScale);
  const frostAmount = useAppSelector(selectFrostAmount);
  const ornamentItems = useAppSelector(selectOrnamentItems);
  const lightsConfig = useAppSelector(selectLightsConfig);
  const topperState = useAppSelector(selectTopperState);

  const activeSharedTree = useMemo(
    () =>
      effectiveSharedId
        ? savedTrees.find(
            (t) => t.id === effectiveSharedId || t.sharedTreeId === effectiveSharedId
          ) || null
        : null,
    [savedTrees, effectiveSharedId]
  );

  const linkedPersonalSharedTree = useMemo(
    () =>
      savedTrees.find(
        (t) => t.linkedFromPersonal && t.ownerId === SIMULATED_CURRENT_USER.id
      ) || null,
    [savedTrees]
  );

  const shareModalTree = activeSharedTree || linkedPersonalSharedTree;

  const hasCurrentUserUsedSlot = useMemo(() => {
    if (!activeSharedTree) return false;
    const used = Array.isArray(activeSharedTree.usedContributionUserIds)
      ? activeSharedTree.usedContributionUserIds
      : activeSharedTree.contributors || [];
    return used.includes(SIMULATED_CURRENT_USER.id);
  }, [activeSharedTree]);

  const isCurrentUserMember = useMemo(() => {
    if (!activeSharedTree) return false;
    if (activeSharedTree.ownerId === SIMULATED_CURRENT_USER.id) return true;
    return (activeSharedTree.members || []).some(
      (m) => m.id === SIMULATED_CURRENT_USER.id
    );
  }, [activeSharedTree]);

  const handlePlaceSharedDecoration = (payload) => {
    if (!activeSharedTree) return;
    if (!isCurrentUserMember) {
      navigate(`/join/${activeSharedTree.shareId}`);
      return;
    }
    dispatch(
      addGroupContribution({
        sharedTreeId: activeSharedTree.sharedTreeId,
        decoration: {
          decorationId: payload.id,
          sharedTreeId: activeSharedTree.sharedTreeId,
          contributorId: SIMULATED_CURRENT_USER.id,
          contributorName: SIMULATED_CURRENT_USER.name,
          decorationType: payload.shape,
          name: payload.name,
          color: payload.color,
          position: payload.position,
          rotation: payload.rotation,
          scale: payload.scale,
          metalness: payload.metalness,
          roughness: payload.roughness,
        },
      })
    );
    setSelectedSharedDecorationId(payload.id);
  };

  const unlinkedPreviewConfig = useMemo(
    () => ({
      treeConfiguration: {
        treeStyle: treeStyleId,
        foliageColor: treeColor,
        colorModified,
        trunkColor,
        scale: treeScale,
        widthScale,
        frostAmount,
      },
      decorations: ornamentItems.map((o) => ({
        decorationId: o.id,
        decorationType: o.shape,
        color: o.color,
        position: o.position,
        rotation: o.rotation,
        scale: o.scale,
      })),
      topper: topperState,
      lighting: lightsConfig,
    }),
    [
      treeStyleId,
      treeColor,
      colorModified,
      trunkColor,
      treeScale,
      widthScale,
      frostAmount,
      ornamentItems,
      topperState,
      lightsConfig,
    ]
  );

  const canUndo = !activeSharedTree && canUndoPersonal;
  const canRedo = !activeSharedTree && canRedoPersonal;

  const handleUndo = () => {
    if (activeSharedTree || !canUndoPersonal) return;
    dispatch(undoPersonal());
  };

  const handleRedo = () => {
    if (activeSharedTree || !canRedoPersonal) return;
    dispatch(redoPersonal());
  };

  const [isSceneReady, setIsSceneReady] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [studioInspection, setStudioInspection] = useState(false);
  const [cameraAction, setCameraAction] = useState({ type: 'reset', seq: 0 });
  const sidebarRef = useRef(null);

  useEffect(() => {
    const el = sidebarRef.current;
    if (!el) return;
    gsap.to(el, {
      x: isSidebarOpen ? 0 : 340,
      opacity: isSidebarOpen ? 1 : 0,
      duration: 0.32,
      ease: 'power3.out',
    });
  }, [isSidebarOpen]);

  const triggerCamera = (type) => {
    setCameraAction((prev) => ({ type, seq: prev.seq + 1 }));
  };

  const handleSelectCategory = (categoryId) => {
    if (categoryId === 'share') {
      setIsShareOpen(true);
      dispatch(setActiveSection('tree'));
      return;
    }
    setIsSidebarOpen(true);
  };

  return (
    <div className="relative flex h-dvh w-screen flex-col overflow-hidden bg-[#061522]">
      <LoadingScreen isReady={isSceneReady} error={loadError} />

      <TopNav />

      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        <LeftSidebar onSelectCategory={handleSelectCategory} />

        <div
          className={`relative min-h-0 flex-1 ${
            isPlacementArmed && !(activeSharedTree && hasCurrentUserUsedSlot)
              ? 'cursor-crosshair'
              : ''
          }`}
        >
          <ChristmasScene
            onReady={() => setIsSceneReady(true)}
            onError={(msg) => setLoadError(msg)}
            cameraAction={cameraAction}
            sharedTree={activeSharedTree}
            selectedSharedDecorationId={selectedSharedDecorationId}
            onSelectSharedDecoration={setSelectedSharedDecorationId}
            onOrnamentSelected={(selectedId) => {
              const itemsList = activeSharedTree
                ? activeSharedTree.decorations || []
                : ornamentItems;
              const hit = itemsList.find(
                (i) => (i.id || i.decorationId) === selectedId
              );
              const isGift =
                (hit?.shape || hit?.decorationType) === 'gift' ||
                hit?.category === 'gifts';
              dispatch(setActiveSection(isGift ? 'gifts' : 'decorate'));
              setIsSidebarOpen(true);
            }}
            onPlaceSharedDecoration={handlePlaceSharedDecoration}
            onPlacementRejected={handlePlacementRejected}
            rightPanelRef={sidebarRef}
            rightPanelOpen={isSidebarOpen}
            studioInspection={studioInspection}
          />

          {/* Responsive Top Overlay Row: Camera/Undo Controls + Shared Banner / Placement Hint */}
          <div
            className={`pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2 transition-[padding] duration-300 ${
              isSidebarOpen ? 'lg:pr-[326px]' : ''
            }`}
          >
            {/* Camera & Undo/Redo Controls */}
            <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#D6AD43]/25 bg-[#061812]/85 p-1 shadow-lg backdrop-blur-xl">
              <button
                type="button"
                disabled={!canUndo}
                onClick={handleUndo}
                title={
                  activeSharedTree
                    ? 'Undo is only available in your personal tree'
                    : 'Undo'
                }
                aria-label="Undo change"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#F7F3E9]/80 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={handleRedo}
                title={
                  activeSharedTree
                    ? 'Redo is only available in your personal tree'
                    : 'Redo'
                }
                aria-label="Redo change"
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#F7F3E9]/80 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <span className="mx-0.5 h-4 w-px bg-[#F7F3E9]/15" />
              <button
                type="button"
                onClick={() => triggerCamera('reset')}
                title="Reset camera"
                aria-label="Reset camera"
                className="flex h-7 items-center gap-1 rounded-full px-2 text-[10.5px] font-medium text-[#F7F3E9]/85 transition-colors hover:bg-white/10 sm:px-2.5"
              >
                <RotateCcw className="h-3 w-3 text-[#D6AD43]" />
                <span className="hidden sm:inline">Reset</span>
              </button>
              <button
                type="button"
                onClick={() => triggerCamera('front')}
                title="Front view"
                aria-label="Front view"
                className="flex h-7 items-center gap-1 rounded-full px-2 text-[10.5px] font-medium text-[#F7F3E9]/85 transition-colors hover:bg-white/10 sm:px-2.5"
              >
                <Eye className="h-3 w-3 text-[#D6AD43]" />
                <span className="hidden sm:inline">Front</span>
              </button>
              <span className="mx-0.5 h-4 w-px bg-[#F7F3E9]/15" />
              <button
                type="button"
                onClick={() => setStudioInspection((v) => !v)}
                title="Toggle Studio Inspection / Village Background"
                className={`flex h-7 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-medium transition-colors ${
                  studioInspection
                    ? 'bg-[#D6AD43]/20 text-[#F5D78E]'
                    : 'text-[#F7F3E9]/85 hover:bg-white/10'
                }`}
              >
                <span>{studioInspection ? 'Studio' : 'Village'}</span>
              </button>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <ARLaunchButton sharedTree={activeSharedTree} />
            </div>

            {/* Shared Tree Context Banner */}
            {activeSharedTree && (
              <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1.5 rounded-2xl border border-[#D6AD43]/35 bg-[#041512]/90 px-3 py-1.5 text-xs shadow-xl backdrop-blur-xl sm:gap-2 sm:py-2">
                <button
                  type="button"
                  onClick={() => navigate('/my-trees')}
                  className="inline-flex items-center gap-1 rounded-full border border-[#F7F3E9]/15 bg-white/5 px-2.5 py-1 text-[10.5px] font-medium text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/40 hover:text-[#F5D78E]"
                >
                  <ArrowLeft className="h-3 w-3" />
                  My Trees
                </button>

                <span className="flex items-center gap-1.5 font-semibold tracking-wide text-[#F5D78E]">
                  <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                  <span className="hidden text-[10px] uppercase tracking-[0.14em] text-[#8BA399] sm:inline">
                    SHARED TREE ·
                  </span>
                  <span className="max-w-[140px] truncate sm:max-w-none">
                    {activeSharedTree.groupName}
                  </span>
                </span>

                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    activeSharedTree.visibility === 'public'
                      ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {activeSharedTree.visibility === 'public' ? (
                    <Globe className="h-2.5 w-2.5" />
                  ) : (
                    <Lock className="h-2.5 w-2.5" />
                  )}
                  {activeSharedTree.visibility === 'public' ? 'Public' : 'Private'}
                </span>

                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    hasCurrentUserUsedSlot
                      ? 'border border-[#D6AD43]/35 bg-[#D6AD43]/15 text-[#F5D78E]'
                      : 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  {hasCurrentUserUsedSlot
                    ? 'Your 1 decoration placed'
                    : '1 decoration slot open'}
                </span>

                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#D6AD43] px-2.5 py-1 text-[10.5px] font-semibold text-[#061812] transition-colors hover:bg-[#E7C66E]"
                >
                  <Share2 className="h-3 w-3" />
                  Share
                </button>
              </div>
            )}

            {/* Active Placement Hint Pill */}
            {isPlacementArmed &&
              !activeSharedTree &&
              !placementFeedback && (
                <div className="hidden items-center gap-2 rounded-full border border-[#D6AD43]/30 bg-[#041512]/82 px-3.5 py-1.5 text-[11px] text-[#F5D78E] shadow-lg backdrop-blur-md md:flex">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/30"
                    style={{ backgroundColor: armedCatalogItem.defaultColor }}
                  />
                  <span>
                    Click{' '}
                    {armedCatalogItem.placementMode === 'ground'
                      ? 'ground around tree'
                      : 'tree branches'}{' '}
                    to place <strong>{armedCatalogItem.name}</strong>
                  </span>
                </div>
              )}
          </div>

          {/* Stacked Notification Toasts (Placement Feedback & Shared Mode Rule Alerts) */}
          {(placementFeedback || (activeSharedTree && ruleMessage)) && (
            <div
              className={`pointer-events-none absolute left-1/2 z-30 flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2 ${
                isSidebarOpen ? 'bottom-4 lg:bottom-28 lg:pr-[330px]' : 'bottom-24 lg:bottom-28'
              }`}
            >
              {placementFeedback && (
                <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-amber-400/40 bg-[#0A1E1A]/95 px-4 py-2 text-xs text-amber-200 shadow-2xl backdrop-blur-xl">
                  <span>{placementFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setPlacementFeedback('')}
                    className="text-[10px] font-semibold text-[#D6AD43] hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {activeSharedTree && ruleMessage && (
                <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-amber-400/40 bg-[#0A1E1A]/95 px-4 py-2 text-xs text-amber-200 shadow-2xl backdrop-blur-xl">
                  <span>{ruleMessage}</span>
                  <button
                    type="button"
                    onClick={() => dispatch(clearRuleMessage())}
                    className="text-[10px] font-semibold text-[#D6AD43] hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Floating Right Customization Panel (Desktop) */}
          <aside
            ref={sidebarRef}
            aria-hidden={!isSidebarOpen}
            className={`
              hidden lg:flex
              absolute right-4 top-4 z-20
              w-[306px] max-h-[calc(100%-128px)] flex-col overflow-hidden
              rounded-2xl border border-[#D6AD43]/25
              bg-[#071C16]/88 backdrop-blur-xl
              shadow-[0_20px_50px_rgba(0,0,0,0.45)]
              ${isSidebarOpen ? 'pointer-events-auto' : 'pointer-events-none'}
            `}
          >
            <CustomizationPanel
              onCollapse={() => setIsSidebarOpen(false)}
              sharedTree={activeSharedTree}
              selectedSharedDecorationId={selectedSharedDecorationId}
              onSelectSharedDecoration={setSelectedSharedDecorationId}
              onOpenShare={() => setIsShareOpen(true)}
            />
          </aside>

          {!isSidebarOpen && (
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open customization panel"
              className="flex absolute bottom-24 right-3 z-20 items-center gap-2 rounded-full border border-[#D6AD43]/40 bg-[#071C16]/90 px-3.5 py-2 text-xs font-medium text-[#F7F3E9] shadow-xl backdrop-blur-xl transition-all hover:border-[#D6AD43] hover:text-[#D6AD43] lg:bottom-auto lg:right-4 lg:top-1/2 lg:-translate-y-1/2"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-[#D6AD43]" />
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#D6AD43]" />
              <span>Customize</span>
            </button>
          )}

          <BottomDecorBar
            isSidebarOpen={isSidebarOpen}
            onOpenDecorate={() => setIsSidebarOpen(true)}
          />
        </div>

        {/* Mobile & Tablet Bottom Sheet */}
        {isSidebarOpen && (
          <div className="lg:hidden flex max-h-[42vh] md:max-h-[38vh] shrink-0 flex-col border-t border-[#D6AD43]/20 bg-[#071C16]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl">
            <CustomizationPanel
              onCollapse={() => setIsSidebarOpen(false)}
              sharedTree={activeSharedTree}
              selectedSharedDecorationId={selectedSharedDecorationId}
              onSelectSharedDecoration={setSelectedSharedDecorationId}
              onOpenShare={() => setIsShareOpen(true)}
            />
          </div>
        )}
      </div>

      {/* Reusable Share This Tree Panel */}
      <ShareTreePanel
        isOpen={isShareOpen}
        sharedTree={shareModalTree}
        unlinkedPreviewConfig={unlinkedPreviewConfig}
        onClose={() => setIsShareOpen(false)}
      />
    </div>
  );
}
