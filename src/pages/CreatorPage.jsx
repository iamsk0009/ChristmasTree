import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Eye,
  Globe,
  Lock,
  RotateCcw,
  Sparkles,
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
import {
  DECORATION_ITEMS,
  GIFT_ITEMS,
  ORNAMENT_ITEMS,
} from '../data/decorationCatalog';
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
import { selectCurrentUser, selectIsAuthenticated } from '../features/auth/authSlice';
import { saveAuthRedirectTarget } from '../services/firebase/authService';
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
  subscribeToTreeWishes,
  subscribeToWishDecorations,
} from '../services/firebase/wishService';
import {
  makeSelectAuthorizedTreeWishes,
  selectWishDecorationsForTree,
  setCloudTreeWishDecorations,
  setCloudTreeWishDecorationsError,
  setCloudTreeWishes,
  setCloudTreeWishesError,
} from '../features/wishes/wishesSlice';
import { getNextChristmasRevealAt } from '../utils/christmasReveal';
import { useWishRevealClock } from '../hooks/useWishRevealClock';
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
import { selectActiveSection, selectActiveStep, setActiveSection, setActiveStep } from '../features/configurator/configuratorSlice';
import ChristmasScene from '../components/canvas/ChristmasScene';
import LoadingScreen from '../components/ui/LoadingScreen';
import TopNav from '../components/ui/TopNav';
import FestiveToast from '../components/ui/FestiveToast';
import CreatorStepBar from '../components/creator/CreatorStepBar';
import LeftCreatorSidebar from '../components/creator/LeftCreatorSidebar';
import BottomCustomizationDock from '../components/creator/BottomCustomizationDock';
import BottomDecorationCarousel from '../components/creator/BottomDecorationCarousel';
import BottomTreeControlsPanel from '../components/creator/BottomTreeControlsPanel';
import DecorationCategorySidebar from '../components/creator/DecorationCategorySidebar';
import TreeStyleSidebar from '../components/creator/TreeStyleSidebar';
import TreeInfoPanel from '../components/creator/TreeInfoPanel';
import ShareTreePanel from '../components/shared/ShareTreePanel';
import SharedGroupMembers from '../components/shared/SharedGroupMembers';
import WishDetailModal from '../components/wishes/WishDetailModal';

const DECOR_SECTIONS = new Set(['decorate', 'gifts', 'ornaments', 'lights']);

export default function CreatorPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const urlSharedTreeId = searchParams.get('sharedTreeId');
  const urlPersonalTreeId = searchParams.get('treeId');
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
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
  const activeStep = useAppSelector(selectActiveStep);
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
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);
  const [activeDecorCategory, setActiveDecorCategory] = useState('ornaments');
  const [activeDrag, setActiveDrag] = useState(null);
  const dropPlacementRef = useRef(null);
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
    if (lastPlacedOrnamentSeq <= prevPlacedSeqRef.current) {
      prevPlacedSeqRef.current = lastPlacedOrnamentSeq;
      return;
    }
    prevPlacedSeqRef.current = lastPlacedOrnamentSeq;
    if (activeSharedTree) return;
    setFestiveToast({
      title: 'Beautiful decoration!',
      message: 'Your ornament has been added to your Christmas tree! 🎄',
    });
  }, [lastPlacedOrnamentSeq, activeSharedTree]);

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
    }
  }, [
    activeSharedTree,
    currentUserId,
    activeCatalogId,
    ornamentItems,
    lightsConfig,
    topperState,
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
    const unsubWishDecorations = isCurrentUserMember
      ? subscribeToWishDecorations(
          targetTreeId,
          (decorations) => {
            dispatch(
              setCloudTreeWishDecorations({ treeId: targetTreeId, decorations })
            );
          },
          (err) => {
            dispatch(
              setCloudTreeWishDecorationsError({
                treeId: targetTreeId,
                message: err?.message || 'Could not sync wish keepsakes.',
              })
            );
          }
        )
      : () => {};
    const unsubWishes =
      isCurrentUserMember && canUseCloudPersonal
        ? subscribeToTreeWishes(
            targetTreeId,
            (wishes) => {
              dispatch(setCloudTreeWishes({ treeId: targetTreeId, wishes }));
            },
            (err) => {
              dispatch(
                setCloudTreeWishesError({
                  treeId: targetTreeId,
                  message: err?.message || 'Could not sync wishes.',
                })
              );
            },
            { uid: currentUserId }
          )
        : () => {};

    return () => {
      active = false;
      unsubTree();
      unsubOrnaments();
      unsubMembers();
      unsubContribs();
      unsubWishDecorations();
      unsubWishes();
    };
  }, [effectiveSharedId, activeSharedTree?.id, isCurrentUserMember, canUseCloudPersonal, currentUserId, dispatch]);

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

  const [selectedCreatorWish, setSelectedCreatorWish] = useState(null);
  const revealNow = useWishRevealClock();
  const selectAuthorizedCreatorWishes = useMemo(makeSelectAuthorizedTreeWishes, []);
  const authorizedCreatorWishes = useAppSelector((state) =>
    selectAuthorizedCreatorWishes(state, activeSharedTree, currentUserId, revealNow)
  );
  const creatorWishDecorations = useAppSelector((state) =>
    selectWishDecorationsForTree(
      state,
      activeSharedTree?.sharedTreeId || activeSharedTree?.id || null
    )
  );

  const handleSelectCreatorWishById = useCallback(
    (wishId) => {
      if (!activeSharedTree || !isCurrentUserMember || !wishId) return;
      const found = authorizedCreatorWishes.find((w) => w.id === wishId);
      if (found) {
        setSelectedCreatorWish(found);
        return;
      }
      const meta = creatorWishDecorations.find(
        (wd) => (wd.wishId || wd.id) === wishId
      );
      if (!meta) return;
      setSelectedCreatorWish({
        id: meta.wishId || meta.id,
        treeId: meta.treeId || activeSharedTree.id,
        senderId: meta.senderId || null,
        publicSenderName: meta.isAnonymous ? 'Anonymous' : meta.senderLabel || 'Friend',
        isAnonymous: Boolean(meta.isAnonymous),
        message: null,
        ornamentId: null,
        visibility: 'friends',
        revealAt: getNextChristmasRevealAt(),
        status: 'locked',
        isRevealed: false,
        createdAt: meta.createdAt,
      });
    },
    [activeSharedTree, isCurrentUserMember, authorizedCreatorWishes, creatorWishDecorations]
  );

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
  const canOpenCloudShare = Boolean(
    !isFirebaseConfigured ||
      (isAuthenticated && authUser?.id && !authUser?.isPreviewSession)
  );

  const handleOpenShare = useCallback(() => {
    if (canOpenCloudShare) {
      setIsShareOpen(true);
      return;
    }

    const guestSnapshot = {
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
    savePersonalWorkspaceSnapshot(urlPersonalTreeId || 'local', guestSnapshot);

    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('openShare', '1');
    const returnTo = `${location.pathname}?${nextParams.toString()}`;
    saveAuthRedirectTarget(returnTo);
    navigate('/login', {
      state: {
        from: returnTo,
        authRequired: true,
        shareAuth: true,
      },
    });
  }, [
    canOpenCloudShare,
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
    urlPersonalTreeId,
    searchParams,
    location.pathname,
    navigate,
  ]);

  useEffect(() => {
    if (searchParams.get('openShare') !== '1' || !canOpenCloudShare) return;
    setIsShareOpen(true);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('openShare');
    const nextSearch = nextParams.toString();
    navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ''}`, {
      replace: true,
    });
  }, [searchParams, canOpenCloudShare, location.pathname, navigate]);
  const [studioInspection, setStudioInspection] = useState(false);
  const [cameraAction, setCameraAction] = useState({ type: 'reset', seq: 0 });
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

  const triggerCamera = (type) => {
    setCameraAction((prev) => ({ type, seq: prev.seq + 1 }));
  };

  const handleSelectDecorCategory = useCallback(
    (categoryId) => {
      const nextCategory =
        activeSharedTree && categoryId === 'my-decorations'
          ? 'ornaments'
          : categoryId;
      setActiveDecorCategory(nextCategory);
      setIsDockCollapsed(false);
      if (nextCategory === 'gifts') {
        dispatch(setActiveSection('gifts'));
        if (!GIFT_ITEMS.some((g) => g.id === activeCatalogId)) {
          dispatch(setActiveCatalogId(GIFT_ITEMS[0].id));
        }
      } else if (nextCategory === 'ornaments') {
        dispatch(setActiveSection('decorate'));
        if (!ORNAMENT_ITEMS.some((o) => o.id === activeCatalogId)) {
          dispatch(setActiveCatalogId(ORNAMENT_ITEMS[0].id));
        }
      } else if (nextCategory === 'lights') {
        dispatch(setActiveSection('lights'));
      } else if (nextCategory === 'topper') {
        dispatch(setActiveSection('topper'));
      } else if (nextCategory === 'my-decorations') {
        dispatch(setActiveSection('decorate'));
      }
    },
    [dispatch, activeCatalogId, activeSharedTree]
  );

  const handleSelectWorkflowStep = useCallback(
    (stepId) => {
      dispatch(setActiveStep(stepId));
      setIsDockCollapsed(false);
      if (stepId === 3) {
        handleSelectDecorCategory(activeDecorCategory);
        return;
      }
      const sectionByStep = {
        1: 'tree',
        2: 'themes',
        4: 'wishes',
        5: 'share',
      };
      if (sectionByStep[stepId]) {
        dispatch(setActiveSection(sectionByStep[stepId]));
      }
    },
    [dispatch, activeDecorCategory, handleSelectDecorCategory]
  );

  const handleStartPaletteDrag = useCallback((item, startEvent) => {
    if (!item) return;
    setActiveDrag({
      item,
      x: startEvent.clientX,
      y: startEvent.clientY,
    });

    const onPointerMove = (moveEvent) => {
      setActiveDrag((prev) =>
        prev ? { ...prev, x: moveEvent.clientX, y: moveEvent.clientY } : null
      );
    };

    const onPointerEnd = (endEvent) => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      setActiveDrag(null);
      if (endEvent.type === 'pointerup') {
        dropPlacementRef.current?.({
          catalogId: item.id,
          clientX: endEvent.clientX,
          clientY: endEvent.clientY,
        });
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
  }, []);

  const treeInfoStats = useMemo(() => {
    const items = activeSharedTree
      ? activeSharedTree.decorations || []
      : ornamentItems;
    const giftCount = items.filter(
      (d) => d.category === 'gifts' || d.shape === 'gift' || d.decorationType === 'gift'
    ).length;
    const ornamentCount = Math.max(0, items.length - giftCount);
    const lightsEnabled = Boolean(
      activeSharedTree ? activeSharedTree.lighting?.enabled : lightsConfig?.enabled
    );
    const activeTopper = activeSharedTree
      ? activeSharedTree.topper?.type
      : topperState?.type;
    const topperActive = Boolean(activeTopper && activeTopper !== 'none');
    const currentFrost = activeSharedTree
      ? activeSharedTree.treeConfiguration?.frostAmount ?? 0
      : frostAmount;
    const currentTheme = activeSharedTree
      ? activeSharedTree.themeId
      : environmentPreset;
    return {
      ornamentCount,
      giftCount,
      lightsEnabled,
      topperActive,
      frostAmount: currentFrost,
      snowAtmosphereOn: currentTheme === 'winter-snow',
    };
  }, [
    activeSharedTree,
    ornamentItems,
    lightsConfig?.enabled,
    topperState?.type,
    frostAmount,
    environmentPreset,
  ]);

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden overscroll-none bg-[#061522]">
      <LoadingScreen isReady={isSceneReady && !isPersonalCloudLoading} error={loadError} />

      <TopNav />
      <CreatorStepBar
        activeStep={activeStep}
        onSelectStep={handleSelectWorkflowStep}
        sharedTree={activeSharedTree}
        onBack={() => navigate(activeSharedTree ? '/my-trees' : '/select-tree')}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onResetCamera={() => triggerCamera('reset')}
        onFrontCamera={() => triggerCamera('front')}
        isSavingPersonal={saveStatus === 'saving'}
        onSavePersonal={handleSaveChanges}
        onOpenShare={handleOpenShare}
        memberCount={activeSharedTree?.members?.length || 1}
        isMobileMembersOpen={isMobileMembersOpen}
        onToggleMobileMembers={() => {
          setIsMobilePrivacyOpen(false);
          setIsMobileMembersOpen((v) => !v);
        }}
        isMobilePrivacyOpen={isMobilePrivacyOpen}
        onToggleMobilePrivacy={() => {
          setIsMobileMembersOpen(false);
          setIsMobilePrivacyOpen((v) => !v);
        }}
      />
      <FestiveToast toast={festiveToast} onDismiss={handleDismissFestiveToast} />

      <div className="relative flex min-h-0 flex-1 flex-col">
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
              dispatch(setActiveStep(3));
              setActiveDecorCategory(isGift ? 'gifts' : 'ornaments');
              dispatch(setActiveSection(isGift ? 'gifts' : 'decorate'));
              setIsDockCollapsed(false);
            }}
            onPlaceSharedDecoration={handlePlaceSharedDecoration}
            onPlacementRejected={handlePlacementRejected}
            onSelectWish={
              activeSharedTree && isCurrentUserMember
                ? handleSelectCreatorWishById
                : null
            }
            studioInspection={studioInspection}
            onRendererReady={handleRendererReady}
            dropPlacementRef={dropPlacementRef}
          />

          {/* Vertically Centered Left Creator Sidebar (Desktop, below TopNav) */}
          <div className="ct-scroll pointer-events-none hidden lg:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 max-h-[calc(100%-2rem)] flex-col items-start overflow-y-auto">
            <LeftCreatorSidebar
              activeStep={activeStep}
              onSelectStep={handleSelectWorkflowStep}
              sharedTree={activeSharedTree}
              onBack={() => navigate(activeSharedTree ? '/my-trees' : '/select-tree')}
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
              isSavingPersonal={saveStatus === 'saving'}
              onSavePersonal={handleSaveChanges}
              onOpenShare={handleOpenShare}
              memberCount={activeSharedTree?.members?.length || 1}
              isMobileMembersOpen={isMobileMembersOpen}
              onToggleMobileMembers={() => {
                setIsMobilePrivacyOpen(false);
                setIsMobileMembersOpen((v) => !v);
              }}
              isMobilePrivacyOpen={isMobilePrivacyOpen}
              onToggleMobilePrivacy={() => {
                setIsMobileMembersOpen(false);
                setIsMobilePrivacyOpen((v) => !v);
              }}
              onFrontCamera={() => triggerCamera('front')}
              onResetCamera={() => triggerCamera('reset')}
              studioInspection={studioInspection}
              onToggleStudioInspection={() => setStudioInspection((v) => !v)}
            />
          </div>

          {/* Compact Mobile Camera Pill (Right edge, matching mobile mockup) */}
          <div className="pointer-events-auto lg:hidden absolute right-2.5 top-4 z-20 flex flex-col items-center gap-1 rounded-full border border-[#D6AD43]/35 bg-[#051B14]/78 p-1 shadow-lg backdrop-blur-xl">
            <button
              type="button"
              onClick={() => triggerCamera('front')}
              aria-label="Front view"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5D78E] hover:bg-white/10"
            >
              <Eye className="h-3.5 w-3.5 text-[#D6AD43]" />
            </button>
            <button
              type="button"
              onClick={() => triggerCamera('reset')}
              aria-label="Reset view"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#F5D78E] hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#D6AD43]" />
            </button>
          </div>

          {/* Vertically Centered Right Customization Stack (Desktop, below TopNav) */}
          <div className="ct-scroll pointer-events-none hidden lg:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 max-h-[calc(100%-2rem)] flex-col items-end gap-2.5 overflow-y-auto">
            <TreeInfoPanel {...treeInfoStats} />
            {activeStep === 1 && <TreeStyleSidebar sharedTree={activeSharedTree} />}
            {activeStep === 3 && (
              <DecorationCategorySidebar
                activeCategory={
                  activeSharedTree && activeDecorCategory === 'my-decorations'
                    ? 'ornaments'
                    : activeDecorCategory
                }
                onSelectCategory={handleSelectDecorCategory}
                isShared={Boolean(activeSharedTree)}
              />
            )}
          </div>

          {/* Shared Tree Members & Privacy Popovers */}
          {activeSharedTree && isMobileMembersOpen && (
            <div
              role="dialog"
              aria-label="Shared tree members"
              className="ct-scroll absolute right-3 top-3 z-40 max-h-[60vh] w-[min(20rem,calc(100vw-24px))] overflow-y-auto rounded-2xl border border-[#D6AD43]/35 bg-[#041512]/95 p-4 shadow-2xl backdrop-blur-xl"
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

          {activeSharedTree && isMobilePrivacyOpen && (
            <div
              role="dialog"
              aria-label="Tree privacy info"
              className="absolute right-3 top-3 z-40 w-[min(17.5rem,calc(100vw-24px))] rounded-2xl border border-[#D6AD43]/35 bg-[#041512]/95 p-4 text-xs shadow-2xl backdrop-blur-xl"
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

          {/* Stacked Notification Toasts (Placement Feedback & Shared Mode Rule Alerts) */}
          {(placementFeedback || (activeSharedTree && ruleMessage)) && (
            <div
              className={`pointer-events-none absolute left-1/2 z-40 flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2 transition-[bottom] duration-200 ${
                isDockCollapsed ? 'bottom-16' : 'bottom-[156px] lg:bottom-[138px]'
              }`}
            >
              {placementFeedback && (
                <FestiveToast
                  toast={{ message: placementFeedback, variant: 'warning' }}
                  position="inline"
                  duration={0}
                  compact
                  onDismiss={() => setPlacementFeedback('')}
                />
              )}

              {activeSharedTree && ruleMessage && (
                <FestiveToast
                  toast={{ message: ruleMessage, variant: 'warning' }}
                  position="inline"
                  duration={0}
                  compact
                  onDismiss={() => dispatch(clearRuleMessage())}
                />
              )}
            </div>
          )}
          {/* Desktop Step 1 Bottom Tree Controls Panel */}
          {activeStep === 1 && (
            <BottomTreeControlsPanel
              isCollapsed={isDockCollapsed}
              onToggleCollapse={() => setIsDockCollapsed((v) => !v)}
              sharedTree={activeSharedTree}
            />
          )}

          {/* Desktop Step 3 Bottom Decoration Carousel */}
          {activeStep === 3 && (
            <BottomDecorationCarousel
              activeCategory={activeDecorCategory}
              onSelectCategory={handleSelectDecorCategory}
              isCollapsed={isDockCollapsed}
              onToggleCollapse={() => setIsDockCollapsed((v) => !v)}
              sharedTree={activeSharedTree}
              selectedSharedDecorationId={selectedSharedDecorationId}
              onSelectSharedDecoration={setSelectedSharedDecorationId}
              onStartPaletteDrag={handleStartPaletteDrag}
            />
          )}

          {/* Floating Bottom Customization Panel (Mobile for all steps, Desktop for steps 2,4,5) */}
          <BottomCustomizationDock
            className={activeStep === 1 || activeStep === 3 ? 'lg:hidden' : ''}
            activeStep={activeStep}
            activeCategory={activeDecorCategory}
            onSelectCategory={handleSelectDecorCategory}
            isCollapsed={isDockCollapsed}
            onToggleCollapse={() => setIsDockCollapsed((v) => !v)}
            sharedTree={activeSharedTree}
            selectedSharedDecorationId={selectedSharedDecorationId}
            onSelectSharedDecoration={setSelectedSharedDecorationId}
            onStartPaletteDrag={handleStartPaletteDrag}
            hasCurrentUserUsedSlot={hasCurrentUserUsedSlot}
            isFinishingDecoration={isFinishingDecoration}
            onFinishDecoration={handleFinishDecoration}
            isSavingPersonal={saveStatus === 'saving'}
            onSavePersonal={handleSaveChanges}
            onOpenShare={handleOpenShare}
            memberCount={activeSharedTree?.members?.length || 1}
          />
        </div>
      </div>

      {/* Drag Ghost Overlay while dragging a decoration from Bottom Dock */}
      {activeDrag && (
        <div
          className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border border-[#D6AD43] bg-[#061812]/92 px-3 py-1.5 text-xs font-semibold text-[#F5D78E] shadow-2xl backdrop-blur-xl"
          style={{ left: activeDrag.x, top: activeDrag.y }}
        >
          <span
            className="h-3 w-3 rounded-full border border-white/40"
            style={{ backgroundColor: activeDrag.item.defaultColor }}
          />
          <span>{activeDrag.item.name}</span>
        </div>
      )}

      <WishDetailModal
        wish={selectedCreatorWish}
        presentation="creator"
        onClose={() => setSelectedCreatorWish(null)}
      />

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
