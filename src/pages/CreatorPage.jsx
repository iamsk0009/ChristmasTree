import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronLeft,
  Eye,
  Globe,
  Loader2,
  Lock,
  Redo2,
  RotateCcw,
  Save,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  loadPersonalWorkspaceSnapshot,
  savePersonalWorkspaceSnapshot,
} from '../utils/personalWorkspaceStorage';
import {
  hydrateTree,
  selectColorModified,
  selectFrostAmount,
  selectShowTrunk,
  selectTreeColor,
  selectTreeRotation,
  selectTreeScale,
  selectTreeStyleId,
  selectTreeWidthScale,
  selectTrunkColor,
  selectTrunkColorModified,
} from '../features/tree/treeSlice';
import {
  hydrateEnvironment,
  selectEnvironmentPreset,
} from '../features/environment/environmentSlice';
import {
  hydrateOrnaments,
  selectActiveCatalogId,
  selectLastPlacedOrnamentSeq,
  selectLightsConfig,
  selectOrnamentItems,
  setActiveCatalogId,
} from '../features/ornaments/ornamentSlice';
import { hydrateTopper } from '../features/topper/topperSlice';
import {
  redoPersonal,
  selectCanRedoPersonal,
  selectCanUndoPersonal,
  undoPersonal,
} from '../features/history/personalHistory';
import { DECORATION_ITEMS } from '../data/decorationCatalog';
import {
  captureShareTreeWebP,
  getPersonalPreviewKey,
  getSharedPreviewKey,
  loadShareTreePreview,
  saveShareTreePreview,
} from '../services/sharePreviewService';
import { saveCloudTreePreview } from '../services/firebase/treePreviewService';
import { selectTopperState } from '../features/topper/topperSlice';
import {
  addGroupContribution,
  clearActiveSharedTree,
  clearRuleMessage,
  finishCloudSharedContribution,
  finishLocalSharedContribution,
  removeCloudTreeMember,
  revokeCloudInvitation,
  revokeInvitation,
  selectActiveSharedTreeId,
  selectPendingInvitations,
  selectSavedTrees,
  selectSavedTreesRuleMessage,
  setActiveSharedTree,
  setCloudTreeContributions,
  setCloudTreeMembers,
  setCloudTreeOrnaments,
  submitCloudSharedContribution,
  syncLinkedPersonalTree,
  upsertCloudSharedTree,
} from '../features/savedTrees/savedTreesSlice';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';
import { selectCurrentUser } from '../features/auth/authSlice';
import {
  getSharedTreeByShareIdOrToken,
  serializeSharedTreeForRedux,
  subscribeToTree,
  subscribeToTreeMembers,
  updateSharedTreeMetadata,
} from '../services/firebase/treeService';
import {
  buildSharedTreeSaveMetadataPayload,
  canOwnerSyncSharedTreeToCloud,
  getSharedTreeCloudDocId,
} from '../utils/sharedTreeSaveHelper';
import {
  subscribeToTreeContributions,
  subscribeToTreeOrnaments,
} from '../services/firebase/ornamentService';
import {
  createCloudPersonalTree,
  loadCloudPersonalTree,
  saveCloudPersonalTree,
  selectActivePersonalTreeId,
  selectCloudSaveStatus,
  selectPersonalTreeLoading,
  selectPersonalTrees,
  setCloudSaveLocalOnly,
} from '../features/personalTrees/personalTreesSlice';
import { isFirebaseConfigured } from '../services/firebase/firebase';
import {
  canParticipantSelectCatalogType,
  canPersonalSelectCatalogType,
  validateSharedContribution,
} from '../utils/contributionRules';
import { selectActiveSection, setActiveSection } from '../features/configurator/configuratorSlice';
import ChristmasScene from '../components/canvas/ChristmasScene';
import LoadingScreen from '../components/ui/LoadingScreen';
import TopNav from '../components/ui/TopNav';
import FestiveToast from '../components/ui/FestiveToast';
import LeftSidebar from '../components/ui/LeftSidebar';
import CustomizationPanel from '../components/ui/CustomizationPanel';
import MobileDecorBottomSheet from '../components/ui/MobileDecorBottomSheet';
import MobileDecorOverlay from '../components/ui/MobileDecorOverlay';
import MobileExpandableDrawer from '../components/ui/MobileExpandableDrawer';
import ShareTreePanel from '../components/shared/ShareTreePanel';
import SharedGroupMembers from '../components/shared/SharedGroupMembers';
// AR TEMPORARILY DISABLED
// AR will be re-enabled after the main Christmas Tree Creator project is completed.
// Preserve the original implementation. Do not delete.
// import ARLaunchButton from '../features/ar-studio/components/ARLaunchButton';

const DECOR_SECTIONS = new Set(['decorate', 'gifts', 'ornaments', 'lights']);

export default function CreatorPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const urlSharedTreeId = searchParams.get('sharedTreeId');
  const urlPersonalTreeId = searchParams.get('treeId');
  const authUser = useAppSelector(selectCurrentUser);
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;
  const currentUserName = authUser?.name || SIMULATED_CURRENT_USER.name;
  const activePersonalTreeId = useAppSelector(selectActivePersonalTreeId);
  const personalTreesList = useAppSelector(selectPersonalTrees);
  const currentPersonalTreeId = urlPersonalTreeId || activePersonalTreeId || null;
  const currentPersonalTree = useMemo(
    () =>
      currentPersonalTreeId
        ? personalTreesList.find((t) => t.id === currentPersonalTreeId) || null
        : null,
    [personalTreesList, currentPersonalTreeId]
  );
  const isPersonalCloudLoading = useAppSelector(selectPersonalTreeLoading);
  const cloudSaveStatus = useAppSelector(selectCloudSaveStatus);
  const canUseCloudPersonal = Boolean(
    isFirebaseConfigured &&
      authUser?.id &&
      authUser?.emailVerified &&
      !authUser?.isPreviewSession
  );
  const loadedCloudIdRef = useRef(null);
  const contribSubmittingRef = useRef(false);
  const [festiveToast, setFestiveToast] = useState(null);
  const handleDismissFestiveToast = useCallback(() => setFestiveToast(null), []);

  useEffect(() => {
    if (!location.state?.treeCreatedToast) return;
    setFestiveToast({
      title: 'Your Christmas tree is ready!',
      message:
        'Your tree has been created! Add your decoration and invite friends to make it magical together. 🎄',
    });
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [location.pathname, location.search, location.state, navigate]);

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
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isMobileDrawerExpanded, setIsMobileDrawerExpanded] = useState(false);
  const [mobileDecorMode, setMobileDecorMode] = useState('idle'); // 'idle' | 'selecting' | 'placing'
  const [isFinishingDecoration, setIsFinishingDecoration] = useState(false);
  const [isMobileMembersOpen, setIsMobileMembersOpen] = useState(false);
  const [isMobilePrivacyOpen, setIsMobilePrivacyOpen] = useState(false);
  const pendingInvitations = useAppSelector(selectPendingInvitations);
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

  useEffect(() => {
    if (urlSharedTreeId || !urlPersonalTreeId) return;
    if (!canUseCloudPersonal) {
      const localSnap = loadPersonalWorkspaceSnapshot(urlPersonalTreeId);
      if (localSnap) {
        dispatch(hydrateTree(localSnap.tree || {}));
        dispatch(hydrateOrnaments(localSnap.ornaments || { items: [], lights: {} }));
        dispatch(hydrateTopper(localSnap.topper || {}));
        dispatch(hydrateEnvironment(localSnap.environment || { preset: 'classic-red' }));
      }
      return;
    }
    if (loadedCloudIdRef.current === urlPersonalTreeId) return;
    loadedCloudIdRef.current = urlPersonalTreeId;
    dispatch(loadCloudPersonalTree(urlPersonalTreeId))
      .unwrap()
      .catch((err) => {
        const localSnap = loadPersonalWorkspaceSnapshot(urlPersonalTreeId);
        if (localSnap) {
          dispatch(hydrateTree(localSnap.tree || {}));
          dispatch(hydrateOrnaments(localSnap.ornaments || { items: [], lights: {} }));
          dispatch(hydrateTopper(localSnap.topper || {}));
          dispatch(hydrateEnvironment(localSnap.environment || { preset: 'classic-red' }));
        }
        setSaveStatus('error');
        setSaveError(err || 'Could not load cloud tree. Showing local workspace.');
      });
  }, [urlSharedTreeId, urlPersonalTreeId, canUseCloudPersonal, dispatch]);

  const effectiveSharedId = urlSharedTreeId || activeSharedTreeId;

  // Current workspace tree state for unlinked preview
  const treeStyleId = useAppSelector(selectTreeStyleId);
  const treeColor = useAppSelector(selectTreeColor);
  const colorModified = useAppSelector(selectColorModified);
  const trunkColor = useAppSelector(selectTrunkColor);
  const trunkColorModified = useAppSelector(selectTrunkColorModified);
  const treeScale = useAppSelector(selectTreeScale);
  const widthScale = useAppSelector(selectTreeWidthScale);
  const frostAmount = useAppSelector(selectFrostAmount);
  const showTrunk = useAppSelector(selectShowTrunk);
  const treeRotation = useAppSelector(selectTreeRotation);
  const environmentPreset = useAppSelector(selectEnvironmentPreset);
  const ornamentItems = useAppSelector(selectOrnamentItems);
  const lastPlacedOrnamentSeq = useAppSelector(selectLastPlacedOrnamentSeq);
  const prevPlacedSeqRef = useRef(lastPlacedOrnamentSeq);
  const lightsConfig = useAppSelector(selectLightsConfig);
  const topperState = useAppSelector(selectTopperState);

  const activeSharedTree = useMemo(
    () =>
      effectiveSharedId
        ? savedTrees.find(
            (t) =>
              t.id === effectiveSharedId ||
              t.sharedTreeId === effectiveSharedId ||
              t.shareId === effectiveSharedId
          ) || null
        : null,
    [savedTrees, effectiveSharedId]
  );

  useEffect(() => {
    if (activeSection !== 'decorate') {
      setMobileDecorMode('idle');
    }
  }, [activeSection]);

  useEffect(() => {
    if (lastPlacedOrnamentSeq <= prevPlacedSeqRef.current) {
      prevPlacedSeqRef.current = lastPlacedOrnamentSeq;
      return;
    }
    prevPlacedSeqRef.current = lastPlacedOrnamentSeq;
    if (activeSharedTree) return;
    if (mobileDecorMode === 'placing') {
      setMobileDecorMode('idle');
      dispatch(setActiveCatalogId(null));
    }
    setFestiveToast({
      title: 'Beautiful decoration!',
      message: 'Your ornament has been added to your Christmas tree! 🎄',
    });
  }, [lastPlacedOrnamentSeq, activeSharedTree, mobileDecorMode, dispatch]);

  useEffect(() => {
    if (!activeCatalogId) return;
    const check = activeSharedTree
      ? canParticipantSelectCatalogType({
          tree: activeSharedTree,
          contributorId: currentUserId,
          catalogId: activeCatalogId,
        })
      : canPersonalSelectCatalogType({
          items: ornamentItems,
          lights: lightsConfig,
          topper: topperState,
          catalogId: activeCatalogId,
        });
    if (!check.allowed) {
      dispatch(setActiveCatalogId(null));
      if (mobileDecorMode === 'placing') {
        setMobileDecorMode('idle');
      }
    }
  }, [
    activeSharedTree,
    currentUserId,
    activeCatalogId,
    ornamentItems,
    lightsConfig,
    topperState,
    mobileDecorMode,
    dispatch,
  ]);

  const linkedPersonalSharedTree = useMemo(() => {
    if (!currentUserId) return null;
    if (currentPersonalTreeId) {
      return (
        savedTrees.find(
          (t) =>
            t.ownerId === currentUserId &&
            (t.sourcePersonalTreeId === currentPersonalTreeId ||
              (t.linkedFromPersonal && !t.sourcePersonalTreeId))
        ) || null
      );
    }
    return (
      savedTrees.find(
        (t) =>
          t.linkedFromPersonal &&
          t.ownerId === currentUserId &&
          !t.sourcePersonalTreeId
      ) || null
    );
  }, [savedTrees, currentUserId, currentPersonalTreeId]);

  // Real-time Firestore synchronization for active shared tree (tree, ornaments, members, contributions)
  useEffect(() => {
    if (!isFirebaseConfigured || !effectiveSharedId) return undefined;
    let active = true;

    if (!activeSharedTree) {
      getSharedTreeByShareIdOrToken(effectiveSharedId)
        .then((cloudTree) => {
          if (active && cloudTree) {
            dispatch(upsertCloudSharedTree(cloudTree));
          }
        })
        .catch(() => {});
    }

    const targetTreeId = activeSharedTree?.id;
    if (!targetTreeId) {
      return () => {
        active = false;
      };
    }

    const unsubTree = subscribeToTree(
      targetTreeId,
      (docTree) => {
        if (docTree) {
          dispatch(
            upsertCloudSharedTree(serializeSharedTreeForRedux(docTree.id, docTree))
          );
        }
      },
      () => {}
    );
    const unsubOrnaments = subscribeToTreeOrnaments(
      targetTreeId,
      (ornaments) => {
        if (Array.isArray(ornaments)) {
          dispatch(setCloudTreeOrnaments({ treeId: targetTreeId, ornaments }));
        }
      },
      () => {}
    );
    const unsubMembers = subscribeToTreeMembers(
      targetTreeId,
      (members) => {
        if (Array.isArray(members) && members.length > 0) {
          dispatch(setCloudTreeMembers({ treeId: targetTreeId, members }));
        }
      },
      () => {}
    );
    const unsubContribs = subscribeToTreeContributions(
      targetTreeId,
      (contributions) => {
        if (Array.isArray(contributions)) {
          dispatch(
            setCloudTreeContributions({ treeId: targetTreeId, contributions })
          );
        }
      },
      () => {}
    );

    return () => {
      active = false;
      unsubTree();
      unsubOrnaments();
      unsubMembers();
      unsubContribs();
    };
  }, [effectiveSharedId, activeSharedTree?.id, dispatch]);

  const shareModalTree = activeSharedTree;

  const hasCurrentUserUsedSlot = useMemo(() => {
    if (!activeSharedTree) return false;
    const contribs = Array.isArray(activeSharedTree.contributions)
      ? activeSharedTree.contributions
      : [];
    return contribs.some(
      (c) =>
        (c.participantId === currentUserId || c.contributionId === currentUserId) &&
        c.status === 'completed'
    );
  }, [activeSharedTree, currentUserId]);

  const handleFinishDecoration = async () => {
    if (!activeSharedTree || hasCurrentUserUsedSlot || isFinishingDecoration) return;
    if (!isCurrentUserMember) {
      navigate(`/join/${activeSharedTree.shareId}`);
      return;
    }
    setIsFinishingDecoration(true);
    try {
      if (canUseCloudPersonal) {
        await dispatch(
          finishCloudSharedContribution({
            treeId: activeSharedTree.id,
            contributorId: currentUserId,
          })
        ).unwrap();
      } else {
        dispatch(
          finishLocalSharedContribution({
            sharedTreeId: activeSharedTree.sharedTreeId || activeSharedTree.id,
            contributorId: currentUserId,
          })
        );
      }
      setMobileDecorMode('idle');
      dispatch(setActiveCatalogId(null));
      setFestiveToast({
        title: 'Your decoration is complete!',
        message: 'Your decoration is complete! Your contributions are now locked.',
      });
    } catch (err) {
      handlePlacementRejected(
        typeof err === 'string'
          ? err
          : err?.message || 'Could not finalize your decoration.'
      );
    } finally {
      setIsFinishingDecoration(false);
    }
  };

  const isCurrentUserMember = useMemo(() => {
    if (!activeSharedTree) return false;
    if (activeSharedTree.ownerId === currentUserId) return true;
    if (
      Array.isArray(activeSharedTree.memberIds) &&
      activeSharedTree.memberIds.includes(currentUserId)
    ) {
      return true;
    }
    return (activeSharedTree.members || []).some(
      (m) => (m.id || m.uid) === currentUserId
    );
  }, [activeSharedTree, currentUserId]);

  const handlePlaceSharedDecoration = async (payload) => {
    if (!activeSharedTree) return;
    if (!isCurrentUserMember) {
      navigate(`/join/${activeSharedTree.shareId}`);
      return;
    }
    const validation = validateSharedContribution({
      tree: activeSharedTree,
      contributorId: currentUserId,
      catalogId: payload.catalogId || payload.type || payload.shape,
    });

    if (!validation.allowed) {
      handlePlacementRejected(validation.reason);
      return;
    }

    const decorationPayload = {
      decorationId: payload.id,
      sharedTreeId: activeSharedTree.sharedTreeId,
      contributorId: currentUserId,
      contributorName: currentUserName,
      catalogId: payload.catalogId || payload.type || payload.shape,
      decorationType: payload.shape,
      name: payload.name,
      color: payload.color,
      position: payload.position,
      rotation: payload.rotation,
      scale: payload.scale,
      metalness: payload.metalness,
      roughness: payload.roughness,
    };

    if (canUseCloudPersonal) {
      if (contribSubmittingRef.current) {
        handlePlacementRejected('Please wait a moment for the previous decoration save to finish.');
        return;
      }
      contribSubmittingRef.current = true;
      setSelectedSharedDecorationId(payload.id);
      if (mobileDecorMode === 'placing') {
        setMobileDecorMode('idle');
        dispatch(setActiveCatalogId(null));
      }
      try {
        const res = await dispatch(
          submitCloudSharedContribution({
            treeId: activeSharedTree.id,
            decoration: decorationPayload,
          })
        ).unwrap();
        setSelectedSharedDecorationId(res.ornamentId || res.decoration?.decorationId || null);
        setFestiveToast({
          title: 'Decoration added!',
          message:
            'You can keep adding, editing, or removing decorations, then press Finish Decoration when ready.',
        });
      } catch (err) {
        setSelectedSharedDecorationId(null);
        handlePlacementRejected(
          typeof err === 'string'
            ? err
            : err?.message || 'Could not save your contribution.'
        );
      } finally {
        contribSubmittingRef.current = false;
      }
      return;
    }

    dispatch(
      addGroupContribution({
        sharedTreeId: activeSharedTree.sharedTreeId,
        decoration: decorationPayload,
      })
    );
    setSelectedSharedDecorationId(payload.id);
    if (mobileDecorMode === 'placing') {
      setMobileDecorMode('idle');
      dispatch(setActiveCatalogId(null));
    }
    setFestiveToast({
      title: 'Decoration added!',
      message:
        'You can keep adding, editing, or removing decorations, then press Finish Decoration when ready.',
    });
  };

  const unlinkedPreviewConfig = useMemo(
    () => ({
      themeId: environmentPreset,
      treeConfiguration: {
        treeStyle: treeStyleId,
        foliageColor: treeColor,
        colorModified,
        trunkColor,
        trunkColorModified,
        scale: treeScale,
        widthScale,
        frostAmount,
        showTrunk,
        rotationY: treeRotation,
      },
      decorations: ornamentItems.map((o) => ({
        decorationId: o.id,
        catalogId: o.catalogId || o.type || o.shape || 'classic-bauble',
        decorationType: o.shape || o.decorationType || 'bauble',
        shape: o.shape || o.decorationType || 'bauble',
        category:
          o.category || ((o.shape || o.decorationType) === 'gift' ? 'gifts' : 'balls'),
        name: o.name,
        color: o.color,
        position: o.position,
        rotation: o.rotation,
        scale: o.scale,
        metalness: o.metalness,
        roughness: o.roughness,
        isInitialDecoration: true,
        contributorId: null,
        contributorName: null,
      })),
      topper: topperState,
      lighting: lightsConfig,
    }),
    [
      environmentPreset,
      treeStyleId,
      treeColor,
      colorModified,
      trunkColor,
      trunkColorModified,
      treeScale,
      widthScale,
      frostAmount,
      showTrunk,
      treeRotation,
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
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [studioInspection, setStudioInspection] = useState(false);
  const [cameraAction, setCameraAction] = useState({ type: 'reset', seq: 0 });
  const sidebarRef = useRef(null);
  const saveInFlightRef = useRef(false);
  const rendererGetterRef = useRef(null);

  const handleRendererReady = useCallback((getter) => {
    rendererGetterRef.current = getter;
  }, []);

  const activeSharedTreeSignature = useMemo(
    () => (activeSharedTree ? JSON.stringify(activeSharedTree) : ''),
    [activeSharedTree]
  );

  const personalWorkspaceSignature = useMemo(
    () =>
      JSON.stringify({
        treeStyleId,
        treeColor,
        colorModified,
        trunkColor,
        trunkColorModified,
        treeScale,
        widthScale,
        frostAmount,
        showTrunk,
        treeRotation,
        environmentPreset,
        ornamentItems,
        lightsConfig,
        topperState,
      }),
    [
      treeStyleId,
      treeColor,
      colorModified,
      trunkColor,
      trunkColorModified,
      treeScale,
      widthScale,
      frostAmount,
      showTrunk,
      treeRotation,
      environmentPreset,
      ornamentItems,
      lightsConfig,
      topperState,
    ]
  );

  const activeWorkspaceSignature = activeSharedTree
    ? activeSharedTreeSignature
    : personalWorkspaceSignature;
  const latestWorkspaceSignatureRef = useRef(activeWorkspaceSignature);
  latestWorkspaceSignatureRef.current = activeWorkspaceSignature;
  const saveQueuedRef = useRef(false);
  const saveStartSignatureRef = useRef('');
  const handleSaveChangesRef = useRef(null);
  const isPageMountedRef = useRef(true);
  const activeModeKey = activeSharedTree
    ? `shared:${activeSharedTree.id || activeSharedTree.sharedTreeId}`
    : `personal:${urlPersonalTreeId || 'local'}`;
  const saveStartModeRef = useRef(activeModeKey);

  const decorationsSignature = useMemo(
    () =>
      JSON.stringify(
        activeSharedTree ? activeSharedTree.decorations || [] : ornamentItems
      ),
    [activeSharedTree, ornamentItems]
  );
  const prevDecorationsRef = useRef({
    modeKey: activeModeKey,
    sig: decorationsSignature,
  });

  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved' | 'error'
  const [sharedCloudSaveStatus, setSharedCloudSaveStatus] = useState('idle');
  const [saveError, setSaveError] = useState(null);
  const [savedBaselineSignature, setSavedBaselineSignature] = useState('');
  const savedNoticeTimerRef = useRef(null);
  const saveRetryTimerRef = useRef(null);

  useEffect(() => {
    setSavedBaselineSignature(activeWorkspaceSignature);
    setSaveStatus('idle');
    setSharedCloudSaveStatus('idle');
    setSaveError(null);
    prevDecorationsRef.current = {
      modeKey: activeModeKey,
      sig: decorationsSignature,
    };
    // Reset baseline only when switching between personal and shared trees
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModeKey]);

  const hasUnsavedChanges =
    Boolean(savedBaselineSignature) &&
    activeWorkspaceSignature !== savedBaselineSignature;

  useEffect(() => {
    if (hasUnsavedChanges && saveStatus === 'saved') {
      setSaveStatus('idle');
    }
  }, [hasUnsavedChanges, saveStatus]);

  useEffect(() => {
    isPageMountedRef.current = true;
    return () => {
      if (savedNoticeTimerRef.current) clearTimeout(savedNoticeTimerRef.current);
      if (saveRetryTimerRef.current) clearTimeout(saveRetryTimerRef.current);
      isPageMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (
      !activeSharedTree &&
      saveInFlightRef.current &&
      activeModeKey === saveStartModeRef.current &&
      activeWorkspaceSignature !== saveStartSignatureRef.current
    ) {
      saveQueuedRef.current = true;
    }
  }, [activeModeKey, activeSharedTree, activeWorkspaceSignature]);

  const handleSaveChanges = useCallback(async () => {
    if (saveInFlightRef.current) {
      if (!activeSharedTree) saveQueuedRef.current = true;
      return;
    }
    saveInFlightRef.current = true;
    saveStartModeRef.current = activeModeKey;
    saveStartSignatureRef.current = activeWorkspaceSignature;
    const signatureBeingSaved = activeWorkspaceSignature;
    setSaveStatus('saving');
    setSaveError(null);

    try {
      if (activeSharedTree) {
        const serialized = JSON.stringify(savedTrees);
        localStorage.setItem('christmastree_shared_trees_v3', serialized);
        if (!localStorage.getItem('christmastree_shared_trees_v3')) {
          throw new Error('Shared tree storage verification failed.');
        }

        let capturedShared = null;
        if (isSceneReady && rendererGetterRef.current) {
          capturedShared = await captureShareTreeWebP(rendererGetterRef.current());
          if (capturedShared) {
            const key = getSharedPreviewKey(activeSharedTree);
            await saveShareTreePreview(key, capturedShared, {
              previewVersion: activeSharedTree.previewVersion || 1,
              ownerId: activeSharedTree.ownerId || authUser?.id || null,
            });
          }
        }

        if (
          canOwnerSyncSharedTreeToCloud({
            sharedTree: activeSharedTree,
            canUseCloud: canUseCloudPersonal,
            actorId: authUser?.id,
          })
        ) {
          const targetSharedId = getSharedTreeCloudDocId(activeSharedTree);
          const metadataPayload = buildSharedTreeSaveMetadataPayload(activeSharedTree);
          if (!targetSharedId || !metadataPayload) {
            throw new Error('Shared tree ID or configuration is missing.');
          }
          await updateSharedTreeMetadata(
            targetSharedId,
            authUser.id,
            metadataPayload
          );
          if (capturedShared) {
            const nextPreviewVersion = (activeSharedTree.previewVersion || 0) + 1;
            const sharedKey = getSharedPreviewKey(activeSharedTree);
            saveCloudTreePreview({
              treeId: targetSharedId,
              ownerId: authUser.id,
              isShared: true,
              blob: capturedShared.blob,
              width: capturedShared.width,
              height: capturedShared.height,
              previewVersion: nextPreviewVersion,
            }).catch(() => {});
            saveShareTreePreview(sharedKey, capturedShared, {
              previewVersion: nextPreviewVersion,
              ownerId: authUser.id,
            }).catch(() => {});
          }
          setSharedCloudSaveStatus('saved_cloud');
        } else {
          setSharedCloudSaveStatus('local_only');
        }
      } else {
        const personalSnapshot = {
          tree: {
            styleId: treeStyleId,
            color: treeColor,
            colorModified,
            trunkColor,
            trunkColorModified,
            scale: treeScale,
            widthScale,
            frostAmount,
            showTrunk,
            rotationY: treeRotation,
          },
          ornaments: {
            items: ornamentItems,
            lights: lightsConfig,
          },
          topper: topperState,
          environment: {
            preset: environmentPreset,
            snowfallEnabled: false,
          },
        };
        const storageTreeKey = urlPersonalTreeId || 'local';
        if (!savePersonalWorkspaceSnapshot(storageTreeKey, personalSnapshot)) {
          throw new Error('Personal tree storage verification failed.');
        }
        if (!urlPersonalTreeId) {
          localStorage.setItem(
            'christmastree_tree_v1',
            JSON.stringify(personalSnapshot.tree)
          );
          localStorage.setItem(
            'christmastree_ornaments_v1',
            JSON.stringify(personalSnapshot.ornaments)
          );
          localStorage.setItem(
            'christmastree_topper_v1',
            JSON.stringify(personalSnapshot.topper)
          );
          localStorage.setItem(
            'christmastree_env_v1',
            JSON.stringify(personalSnapshot.environment)
          );
        }
        if (linkedPersonalSharedTree) {
          dispatch(syncLinkedPersonalTree(unlinkedPreviewConfig));
        }

        let capturedPersonal = null;
        if (isSceneReady && rendererGetterRef.current) {
          capturedPersonal = await captureShareTreeWebP(rendererGetterRef.current());
          if (capturedPersonal) {
            await saveShareTreePreview(
              getPersonalPreviewKey(
                currentPersonalTreeId || urlPersonalTreeId,
                authUser?.id || null
              ),
              capturedPersonal,
              {
                previewVersion: currentPersonalTree?.previewVersion || 1,
                ownerId: authUser?.id || null,
              }
            );
            if (linkedPersonalSharedTree) {
              await saveShareTreePreview(
                getSharedPreviewKey(linkedPersonalSharedTree),
                capturedPersonal,
                {
                  previewVersion: linkedPersonalSharedTree.previewVersion || 1,
                  ownerId: authUser?.id || null,
                }
              );
            }
          }
        }

        if (canUseCloudPersonal) {
          const cloudTreePayload = {
            tree: {
              type: treeStyleId.replace(/-tree$/, '') || 'classic',
              ...personalSnapshot.tree,
            },
            ornaments: personalSnapshot.ornaments,
            topper: personalSnapshot.topper,
            environment: personalSnapshot.environment,
          };

          const targetCloudId = urlPersonalTreeId || null;
          let resolvedCloudId = targetCloudId;
          if (targetCloudId) {
            await dispatch(
              saveCloudPersonalTree({
                treeId: targetCloudId,
                ...cloudTreePayload,
              })
            ).unwrap();
          } else {
            const created = await dispatch(
              createCloudPersonalTree({
                uid: authUser.id,
                ownerName: authUser.name,
                treeName: 'My Christmas Tree',
                ...cloudTreePayload,
              })
            ).unwrap();
            resolvedCloudId = created.id;
            loadedCloudIdRef.current = created.id;
            navigate(`/create?treeId=${encodeURIComponent(created.id)}`, {
              replace: true,
            });
          }

          if (capturedPersonal && resolvedCloudId) {
            const nextPreviewVersion = (currentPersonalTree?.previewVersion || 0) + 1;
            saveCloudTreePreview({
              treeId: resolvedCloudId,
              ownerId: authUser.id,
              isShared: false,
              blob: capturedPersonal.blob,
              width: capturedPersonal.width,
              height: capturedPersonal.height,
              previewVersion: nextPreviewVersion,
            }).catch(() => {});
            saveShareTreePreview(
              getPersonalPreviewKey(resolvedCloudId, authUser.id),
              capturedPersonal,
              {
                previewVersion: nextPreviewVersion,
                ownerId: authUser.id,
              }
            ).catch(() => {});
          }
        } else {
          dispatch(setCloudSaveLocalOnly());
        }
      }

      setSavedBaselineSignature(signatureBeingSaved);
      setSaveStatus('saved');
      if (savedNoticeTimerRef.current) clearTimeout(savedNoticeTimerRef.current);
      savedNoticeTimerRef.current = setTimeout(() => {
        setSaveStatus((prev) => (prev === 'saved' ? 'idle' : prev));
      }, 3500);
    } catch (err) {
      if (activeSharedTree) {
        setSharedCloudSaveStatus('error');
      }
      setSaveStatus('error');
      setSaveError(err?.message || 'Could not save changes.');
    } finally {
      saveInFlightRef.current = false;
      const needsFollowUpSave =
        !activeSharedTree &&
        activeModeKey === saveStartModeRef.current &&
        (saveQueuedRef.current ||
          latestWorkspaceSignatureRef.current !== signatureBeingSaved);
      saveQueuedRef.current = false;
      if (needsFollowUpSave && isPageMountedRef.current) {
        if (saveRetryTimerRef.current) clearTimeout(saveRetryTimerRef.current);
        saveRetryTimerRef.current = setTimeout(() => {
          saveRetryTimerRef.current = null;
          handleSaveChangesRef.current?.();
        }, 0);
      }
    }
  }, [
    dispatch,
    isSceneReady,
    activeModeKey,
    activeSharedTree,
    savedTrees,
    linkedPersonalSharedTree,
    unlinkedPreviewConfig,
    activeWorkspaceSignature,
    treeStyleId,
    treeColor,
    colorModified,
    trunkColor,
    trunkColorModified,
    treeScale,
    widthScale,
    frostAmount,
    showTrunk,
    treeRotation,
    ornamentItems,
    lightsConfig,
    topperState,
    environmentPreset,
    canUseCloudPersonal,
    authUser?.id,
    authUser?.name,
    urlPersonalTreeId,
    activePersonalTreeId,
    navigate,
  ]);

  handleSaveChangesRef.current = handleSaveChanges;

  // Automatically save & sync linked shared preview after decoration placement/removal
  useEffect(() => {
    const prev = prevDecorationsRef.current;
    if (prev.modeKey !== activeModeKey) {
      prevDecorationsRef.current = {
        modeKey: activeModeKey,
        sig: decorationsSignature,
      };
      return;
    }
    if (prev.sig === decorationsSignature) return;
    prevDecorationsRef.current = {
      modeKey: activeModeKey,
      sig: decorationsSignature,
    };
    if (ruleMessage) return;
    handleSaveChanges();
  }, [activeModeKey, decorationsSignature, ruleMessage, handleSaveChanges]);

  // Ensure Share modal always has a fresh WebP preview when opened
  useEffect(() => {
    if (!isShareOpen || !isSceneReady || !rendererGetterRef.current) return;
    const key = activeSharedTree
      ? getSharedPreviewKey(activeSharedTree)
      : linkedPersonalSharedTree
        ? getSharedPreviewKey(linkedPersonalSharedTree)
        : getPersonalPreviewKey(
            currentPersonalTreeId || urlPersonalTreeId,
            authUser?.id || null
          );
    captureShareTreeWebP(rendererGetterRef.current()).then((captured) => {
      if (captured) saveShareTreePreview(key, captured);
    });
  }, [
    isShareOpen,
    isSceneReady,
    activeSharedTree,
    linkedPersonalSharedTree,
    currentPersonalTreeId,
    urlPersonalTreeId,
    authUser?.id,
  ]);
  const prevLinkedIdRef = useRef(linkedPersonalSharedTree?.id || null);
  useEffect(() => {
    const nextId = linkedPersonalSharedTree?.id || null;
    if (!nextId || nextId === prevLinkedIdRef.current) {
      prevLinkedIdRef.current = nextId;
      return;
    }
    prevLinkedIdRef.current = nextId;
    if (isSceneReady && rendererGetterRef.current) {
      const sharedKey = getSharedPreviewKey(linkedPersonalSharedTree);
      captureShareTreeWebP(rendererGetterRef.current()).then((captured) => {
        if (captured && sharedKey) saveShareTreePreview(sharedKey, captured);
      });
    }
  }, [linkedPersonalSharedTree, isSceneReady]);

  // Seed a preview once on initial scene ready if none is cached at current version
  useEffect(() => {
    if (!isSceneReady || !rendererGetterRef.current) return undefined;
    const key = activeSharedTree
      ? getSharedPreviewKey(activeSharedTree)
      : getPersonalPreviewKey(
          currentPersonalTreeId || urlPersonalTreeId,
          authUser?.id || null
        );
    if (!key) return undefined;
    let active = true;
    loadShareTreePreview(key).then((existing) => {
      if (!active || existing || !rendererGetterRef.current) return;
      captureShareTreeWebP(rendererGetterRef.current()).then((captured) => {
        if (active && captured) saveShareTreePreview(key, captured);
      });
    });
    return () => {
      active = false;
    };
  }, [
    isSceneReady,
    activeSharedTree,
    currentPersonalTreeId,
    urlPersonalTreeId,
    authUser?.id,
  ]);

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
      setMobileDecorMode('idle');
      dispatch(setActiveSection('tree'));
      return;
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      if (categoryId === 'decorate') {
        setIsSidebarOpen(false);
        setIsMobileDrawerExpanded(false);
        setMobileDecorMode('selecting');
      } else {
        setMobileDecorMode('idle');
      }
      return;
    }
    setIsSidebarOpen(true);
  };

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden overscroll-none bg-[#061522]">
      <LoadingScreen isReady={isSceneReady && !isPersonalCloudLoading} error={loadError} />

      <TopNav />
      <FestiveToast toast={festiveToast} onDismiss={handleDismissFestiveToast} />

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
            placementArmed={Boolean(
              isPlacementArmed && !(activeSharedTree && hasCurrentUserUsedSlot)
            )}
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
              setIsMobileDrawerExpanded(false);
              setIsSidebarOpen(true);
            }}
            onPlaceSharedDecoration={handlePlaceSharedDecoration}
            onPlacementRejected={handlePlacementRejected}
            rightPanelRef={sidebarRef}
            rightPanelOpen={isSidebarOpen}
            studioInspection={studioInspection}
            onRendererReady={handleRendererReady}
          />

          {/* Responsive Top Overlay Row: Camera/Undo Controls + Shared Banner / Placement Hint */}
          <div
            className={`pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2 transition-[padding] duration-300 ${
              isSidebarOpen ? 'lg:pr-[326px]' : ''
            }`}
          >
            {/* Camera & Undo/Redo Controls */}
            <div
              className={`pointer-events-auto ${
                activeSharedTree ? 'hidden lg:flex' : 'flex'
              } items-center gap-1 rounded-full border border-[#D6AD43]/25 bg-[#061812]/85 p-1 shadow-lg backdrop-blur-xl`}
            >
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
                className="hidden sm:flex h-7 items-center gap-1 rounded-full px-2 text-[10.5px] font-medium text-[#F7F3E9]/85 transition-colors hover:bg-white/10 sm:px-2.5"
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

            <div
              className={`pointer-events-auto ${
                activeSharedTree ? 'hidden lg:flex' : 'flex'
              } flex-wrap items-center gap-1.5 sm:gap-2`}
            >
              <button
                type="button"
                disabled={saveStatus === 'saving'}
                onClick={handleSaveChanges}
                title={saveError || 'Save current tree and decorations'}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold tracking-wide shadow-lg backdrop-blur-md transition-all disabled:cursor-not-allowed disabled:opacity-60 sm:px-3 ${
                  saveStatus === 'error'
                    ? 'border-rose-400/55 bg-rose-950/90 text-rose-200 hover:border-rose-300'
                    : saveStatus === 'saved'
                      ? 'border-emerald-400/55 bg-emerald-950/90 text-emerald-200'
                      : hasUnsavedChanges
                        ? 'border-[#D6AD43] bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] text-[#061812] hover:brightness-105'
                        : 'border-[#D6AD43]/40 bg-[#061812]/88 text-[#F5D78E] hover:border-[#D6AD43]'
                }`}
              >
                {saveStatus === 'saving' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span className="hidden sm:inline">Saving...</span>
                    <span className="sm:hidden">Saving</span>
                  </>
                ) : saveStatus === 'saved' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {activeSharedTree
                        ? sharedCloudSaveStatus === 'saved_cloud'
                          ? 'Saved to Cloud'
                          : 'Saved Locally'
                        : canUseCloudPersonal && cloudSaveStatus === 'saved_cloud'
                          ? 'Saved to Cloud'
                          : 'Saved Locally'}
                    </span>
                    <span className="sm:hidden">Saved</span>
                  </>
                ) : saveStatus === 'error' ? (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {canUseCloudPersonal ? 'Cloud Save Failed' : 'Save Failed'}
                    </span>
                    <span className="sm:hidden">Retry</span>
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {hasUnsavedChanges ? 'Save Changes *' : 'Save Changes'}
                    </span>
                    <span className="sm:hidden">
                      {hasUnsavedChanges ? 'Save *' : 'Save'}
                    </span>
                  </>
                )}
              </button>

              {!activeSharedTree && (
                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  aria-label="Share tree"
                  className="sm:hidden inline-flex h-8 items-center gap-1 rounded-full border border-[#D6AD43]/40 bg-[#061812]/88 px-2.5 text-[11px] font-semibold text-[#F5D78E] shadow-lg backdrop-blur-md"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#D6AD43]" />
                  <span>Share</span>
                </button>
              )}

              {/* AR TEMPORARILY DISABLED
                  AR will be re-enabled after the main Christmas Tree Creator project is completed.
                  Preserve the original implementation. Do not delete.
                  <ARLaunchButton sharedTree={activeSharedTree} /> */}
            </div>

            {/* Mobile Shared Tree Floating Corner Controls */}
            {activeSharedTree && (
              <div className="lg:hidden flex w-full items-start justify-between gap-2">
                {/* Top-Left: Circular Back Button */}
                <button
                  type="button"
                  onClick={() => navigate('/my-trees')}
                  aria-label="Back to My Trees"
                  className="pointer-events-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D6AD43]/45 bg-[#061812]/80 text-[#F5D78E] shadow-lg backdrop-blur-xl transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F]/90"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>

                {/* Top-Right: Members, Privacy, Share Circular Icon Buttons */}
                <div className="pointer-events-auto relative flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobilePrivacyOpen(false);
                      setIsMobileMembersOpen((v) => !v);
                    }}
                    aria-label="Group members"
                    aria-expanded={isMobileMembersOpen}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-lg backdrop-blur-xl transition-colors ${
                      isMobileMembersOpen
                        ? 'border-[#D6AD43] bg-[#0B291F]/95 text-[#F5D78E]'
                        : 'border-[#D6AD43]/45 bg-[#061812]/80 text-[#D6AD43] hover:border-[#D6AD43] hover:bg-[#0B291F]/90'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMembersOpen(false);
                      setIsMobilePrivacyOpen((v) => !v);
                    }}
                    aria-label={
                      activeSharedTree.visibility === 'public'
                        ? 'Public tree privacy info'
                        : 'Private tree privacy info'
                    }
                    aria-expanded={isMobilePrivacyOpen}
                    className={`flex h-10 w-10 items-center justify-center rounded-full border shadow-lg backdrop-blur-xl transition-colors ${
                      isMobilePrivacyOpen
                        ? 'border-[#D6AD43] bg-[#0B291F]/95 text-[#F5D78E]'
                        : 'border-[#D6AD43]/45 bg-[#061812]/80 text-[#D6AD43] hover:border-[#D6AD43] hover:bg-[#0B291F]/90'
                    }`}
                  >
                    {activeSharedTree.visibility === 'public' ? (
                      <Globe className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMembersOpen(false);
                      setIsMobilePrivacyOpen(false);
                      setIsShareOpen(true);
                    }}
                    aria-label="Share tree"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D6AD43]/45 bg-[#061812]/80 text-[#D6AD43] shadow-lg backdrop-blur-xl transition-colors hover:border-[#D6AD43] hover:bg-[#0B291F]/90"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>

                  {/* Mobile Members Popover */}
                  {isMobileMembersOpen && (
                    <div
                      role="dialog"
                      aria-label="Shared tree members"
                      className="ct-scroll absolute right-0 top-12 z-40 max-h-[60vh] w-[min(20rem,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#D6AD43]/35 bg-[#041512]/95 p-4 shadow-2xl backdrop-blur-xl"
                    >
                      <div className="mb-3 flex items-center justify-between border-b border-[#F7F3E9]/10 pb-2">
                        <span className="truncate text-xs font-semibold text-[#F5D78E]">
                          {activeSharedTree.groupName}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsMobileMembersOpen(false)}
                          aria-label="Close members"
                          className="text-[11px] font-medium text-[#8BA399] hover:text-[#F7F3E9]"
                        >
                          Close
                        </button>
                      </div>
                      <SharedGroupMembers
                        sharedTree={activeSharedTree}
                        pendingInvitations={pendingInvitations}
                        onRevokeInvitation={async (id) => {
                          if (!currentUserId) return;
                          if (useCloudShared) {
                            await dispatch(
                              revokeCloudInvitation({ id, actorId: currentUserId })
                            );
                          } else {
                            dispatch(revokeInvitation({ id, actorId: currentUserId }));
                          }
                        }}
                        onRemoveMember={async (member) => {
                          if (!currentUserId || !useCloudShared || !member?.id) return;
                          await dispatch(
                            removeCloudTreeMember({
                              treeId: activeSharedTree.id,
                              memberUid: member.id,
                              actorUid: currentUserId,
                            })
                          );
                        }}
                        compact
                      />
                    </div>
                  )}

                  {/* Mobile Privacy Info Popover */}
                  {isMobilePrivacyOpen && (
                    <div
                      role="dialog"
                      aria-label="Tree privacy info"
                      className="absolute right-0 top-12 z-40 w-[min(17.5rem,calc(100vw-24px))] rounded-2xl border border-[#D6AD43]/35 bg-[#041512]/95 p-4 text-xs shadow-2xl backdrop-blur-xl"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#F5D78E]">
                          {activeSharedTree.visibility === 'public' ? (
                            <Globe className="h-3.5 w-3.5 text-emerald-300" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-amber-300" />
                          )}
                          {activeSharedTree.visibility === 'public'
                            ? 'Public Tree'
                            : 'Private Tree'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsMobilePrivacyOpen(false)}
                          aria-label="Close privacy info"
                          className="text-[11px] font-medium text-[#8BA399] hover:text-[#F7F3E9]"
                        >
                          Close
                        </button>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#8BA399]">
                        {activeSharedTree.visibility === 'public'
                          ? 'Visible on Explore. Only accepted members can decorate or leave wishes.'
                          : 'Invite only. Only accepted members can view or decorate this tree.'}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between border-t border-[#F7F3E9]/10 pt-2 text-[10.5px] text-[#F7F3E9]/80">
                        <span className="truncate">
                          Host: {activeSharedTree.ownerName || 'Owner'}
                        </span>
                        <span className="shrink-0 text-[#D6AD43]">
                          {activeSharedTree.members?.length || 1} members
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Shared Tree Context Banner (Desktop) */}
            {activeSharedTree && (
              <div className="pointer-events-auto hidden lg:flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-[#D6AD43]/35 bg-[#041512]/90 px-3 py-2 text-xs shadow-xl backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => navigate('/my-trees')}
                  aria-label="Back to My Trees"
                  className="inline-flex items-center gap-1 rounded-full border border-[#F7F3E9]/15 bg-white/5 px-2 py-0.5 text-[10.5px] font-medium text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/40 hover:text-[#F5D78E] sm:px-2.5 sm:py-1"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span className="hidden sm:inline">My Trees</span>
                </button>

                <span className="flex items-center gap-1.5 font-semibold tracking-wide text-[#F5D78E]">
                  <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                  <span className="hidden text-[10px] uppercase tracking-[0.14em] text-[#8BA399] sm:inline">
                    SHARED TREE ·
                  </span>
                  <span className="max-w-[100px] truncate sm:max-w-none">
                    {activeSharedTree.groupName}
                  </span>
                </span>

                <span
                  className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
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

                {hasCurrentUserUsedSlot ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/40 bg-[#D6AD43]/15 px-2 py-0.5 text-[10px] font-medium text-[#F5D78E]">
                    <Lock className="h-2.5 w-2.5" />
                    <span className="hidden sm:inline">Completed · Locked</span>
                    <span className="sm:hidden">Locked</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isFinishingDecoration}
                    onClick={handleFinishDecoration}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/30 disabled:opacity-60 sm:py-1"
                  >
                    <Check className="h-3 w-3" />
                    <span>
                      {isFinishingDecoration ? 'Finishing...' : 'Finish Decoration'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsShareOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#D6AD43] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#061812] transition-colors hover:bg-[#E7C66E] sm:py-1"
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
                isSidebarOpen
                  ? 'bottom-4 lg:bottom-6 lg:pr-[330px]'
                  : activeSharedTree
                    ? 'bottom-16 lg:bottom-6'
                    : 'bottom-24 lg:bottom-6'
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
              w-[306px] max-h-[calc(100%-32px)] flex-col overflow-hidden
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
              className="hidden lg:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 items-center gap-2 rounded-full border border-[#D6AD43]/40 bg-[#071C16]/90 px-3.5 py-2 text-xs font-medium text-[#F7F3E9] shadow-xl backdrop-blur-xl transition-all hover:border-[#D6AD43] hover:text-[#D6AD43]"
            >
              <ChevronLeft className="h-3.5 w-3.5 text-[#D6AD43]" />
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#D6AD43]" />
              <span>Customize</span>
            </button>
          )}

          {/* Mobile Tap-to-Place Floating Pill (hidden in Decorate mode, which uses MobileDecorOverlay) */}
          {isPlacementArmed &&
            activeSection !== 'decorate' &&
            !(activeSharedTree && hasCurrentUserUsedSlot) &&
            !isSidebarOpen &&
            !placementFeedback && (
              <div
                className={`md:hidden pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3 ${
                  activeSharedTree ? 'bottom-14' : 'bottom-2.5'
                }`}
              >
                <div className="flex items-center gap-2 rounded-full border border-[#D6AD43]/40 bg-[#041512]/90 px-3.5 py-1.5 text-[11px] text-[#F5D78E] shadow-lg backdrop-blur-md">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/30"
                    style={{ backgroundColor: armedCatalogItem.defaultColor }}
                  />
                  <span>
                    Tap{' '}
                    {armedCatalogItem.placementMode === 'ground'
                      ? 'ground'
                      : 'tree'}{' '}
                    to place <strong>{armedCatalogItem.name}</strong>
                  </span>
                </div>
              </div>
            )}

          {/* Mobile Floating Finish Decoration Button (Shared Tree only, above bottom panel) */}
          {activeSharedTree &&
            !isSidebarOpen &&
            !(activeSection === 'decorate' && mobileDecorMode !== 'idle') && (
              <div className="lg:hidden pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
                {hasCurrentUserUsedSlot ? (
                  <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/40 bg-[#061812]/88 px-4 py-2 text-xs font-medium text-[#F5D78E] shadow-lg backdrop-blur-xl">
                    <Lock className="h-3.5 w-3.5 text-[#D6AD43]" />
                    <span>Completed · Locked</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={isFinishingDecoration}
                    onClick={handleFinishDecoration}
                    className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/60 bg-[#06281E]/92 px-5 py-2 text-xs font-semibold text-[#F7F3E9] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all hover:border-[#D6AD43] hover:bg-[#0B3B2B] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5 text-[#D6AD43]" />
                    <span>
                      {isFinishingDecoration ? 'Finishing...' : 'Finish Decoration'}
                    </span>
                  </button>
                )}
              </div>
            )}

          {/* Mobile Compact Decorate Selection & Placement Bar */}
          {activeSection === 'decorate' && !isSidebarOpen && (
            <MobileDecorOverlay
              mode={mobileDecorMode}
              sharedTree={activeSharedTree}
              onSelectMode={(nextMode) => setMobileDecorMode(nextMode)}
              onCloseSelection={() => setMobileDecorMode('idle')}
              onCancelPlacement={() => setMobileDecorMode('idle')}
            />
          )}
        </div>

        {/* Mobile Contextual Peek Bar (when Customize drawer & Decorate overlay are closed) */}
        {!isSidebarOpen &&
          !(activeSection === 'decorate' && mobileDecorMode !== 'idle') && (
            <MobileDecorBottomSheet
              sharedTree={activeSharedTree}
              onOpenDecoratePanel={() => setMobileDecorMode('selecting')}
              onOpenCustomize={() => {
                setMobileDecorMode('idle');
                setIsMobileDrawerExpanded(false);
                setIsSidebarOpen(true);
              }}
            />
          )}

        {/* Mobile & Tablet Expandable Customization Drawer */}
        {isSidebarOpen && (
          <MobileExpandableDrawer
            title={
              {
                tree: 'Tree Studio',
                themes: 'Themes',
                environment: 'Themes',
                decorate: 'Ornaments',
                lights: 'Lights',
                topper: 'Topper',
                gifts: 'Gifts',
                ornaments: 'Gifts',
                wishes: 'Wishes',
              }[activeSection] || 'Tree Studio'
            }
            isExpanded={isMobileDrawerExpanded}
            onExpandedChange={setIsMobileDrawerExpanded}
            onClose={() => {
              setIsSidebarOpen(false);
              setIsMobileDrawerExpanded(false);
            }}
          >
            <CustomizationPanel
              onCollapse={() => {
                setIsSidebarOpen(false);
                setIsMobileDrawerExpanded(false);
              }}
              sharedTree={activeSharedTree}
              selectedSharedDecorationId={selectedSharedDecorationId}
              onSelectSharedDecoration={setSelectedSharedDecorationId}
              onOpenShare={() => setIsShareOpen(true)}
              isMobileCompact={!isMobileDrawerExpanded}
              onExpandMobile={() => setIsMobileDrawerExpanded(true)}
            />
          </MobileExpandableDrawer>
        )}
      </div>

      {/* Reusable Share This Tree Panel */}
      <ShareTreePanel
        isOpen={isShareOpen}
        sharedTree={shareModalTree}
        personalTreeId={currentPersonalTreeId}
        personalTreeName={currentPersonalTree?.treeName || 'My Christmas Tree'}
        unlinkedPreviewConfig={unlinkedPreviewConfig}
        onClose={() => setIsShareOpen(false)}
        onTreeCreated={(createdTree) => {
          if (createdTree?.id) {
            dispatch(setActiveSharedTree(createdTree.id));
            navigate(`/create?sharedTreeId=${encodeURIComponent(createdTree.id)}`, {
              replace: true,
            });
          }
          setFestiveToast({
            title: 'Your Christmas tree is ready!',
            message:
              'Your tree has been created! Add your decoration and invite friends to make it magical together. 🎄',
          });
        }}
      />
    </div>
  );
}
