import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Ruler,
  Share2,
  Smartphone,
  Sparkles,
  TreePine,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { selectSavedTrees } from '../../savedTrees/savedTreesSlice';
import { selectCurrentUser } from '../../auth/authSlice';
import { loadCloudPersonalTree } from '../../personalTrees/personalTreesSlice';
import { hydrateTree } from '../../tree/treeSlice';
import { hydrateOrnaments } from '../../ornaments/ornamentSlice';
import { hydrateTopper } from '../../topper/topperSlice';
import { hydrateEnvironment } from '../../environment/environmentSlice';
import { loadPersonalWorkspaceSnapshot } from '../../../utils/personalWorkspaceStorage';
import TopNav from '../../../components/ui/TopNav';
import ChristmasScene from '../../../components/canvas/ChristmasScene';
import { isFirebaseConfigured } from '../../../services/firebase/firebase';
import { getSharedTreeByShareIdOrToken } from '../../../services/firebase/treeService';
import { getTreeOrnaments } from '../../../services/firebase/ornamentService';
import { subscribeToWishDecorations } from '../../../services/firebase/wishService';
import { buildOpenTreeUrl } from '../../../utils/shareInvitation';
import {
  selectWishDecorationsForTree,
  setCloudTreeWishDecorations,
} from '../../wishes/wishesSlice';
import {
  AR_DEFAULT_HEIGHT_METERS,
  AR_HEIGHT_PRESETS,
  IOS_AR_SCALE_FACTOR,
} from '../constants/arConstants';
import { detectARCapabilities } from '../services/arCapabilityDetection';
import { serializeTreeForAR } from '../services/arTreeSerializer';
import {
  loadBaseARScene,
  resolveARAssetMode,
  resolveBaseARAssets,
  validateAssetAvailability,
} from '../services/arAssetService';
import {
  buildExportableARTreeGroup,
  disposeObject3DResources,
  exportCustomizedTreeToUSDZ,
} from '../services/arExportService';
import {
  launchAndroidSceneViewer,
  toPublicHttpsUrl,
} from '../services/AndroidSceneViewer';
import { launchIOSQuickLook } from '../services/IOSQuickLook';
import { uploadHostedUsdzBlob } from '../services/arHostedUsdzService';
import { createARError, normalizeARError } from '../utils/arErrors';
import { AR_ERROR_CODES } from '../constants/arConstants';

const DesktopPreview = lazy(() => import('./DesktopPreview'));
const AndroidWebXR = lazy(() => import('./AndroidWebXR'));

const DEVICE_LABELS = {
  webxr: 'Android · WebXR AR Ready',
  scene_viewer: 'Android · Scene Viewer Fallback',
  quick_look: 'iPhone / iPad · Apple AR Quick Look',
  desktop_qr: 'Desktop · 3D Preview & QR Handoff',
  unsupported: 'Browser · AR Unsupported',
};

export default function ARStudioPage() {
  const { shareId } = useParams();
  const [searchParams] = useSearchParams();
  const urlPersonalTreeId = searchParams.get('treeId');
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectCurrentUser);
  const treeState = useAppSelector((s) => s.tree);
  const ornamentsState = useAppSelector((s) => s.ornaments);
  const topperState = useAppSelector((s) => s.topper);
  const environmentState = useAppSelector((s) => s.environment);
  const savedTrees = useAppSelector(selectSavedTrees);
  const loadedPersonalIdRef = useRef(null);

  const [heightMeters, setHeightMeters] = useState(AR_DEFAULT_HEIGHT_METERS);
  const [capabilities, setCapabilities] = useState(null);
  const [assetStatus, setAssetStatus] = useState('checking'); // 'checking' | 'ready' | 'error'
  const [assetError, setAssetError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);
  const [isLaunchingAR, setIsLaunchingAR] = useState(false);
  const [isWebXRActive, setIsWebXRActive] = useState(false);
  const [activeXRSession, setActiveXRSession] = useState(null);
  const [cameraAction, setCameraAction] = useState({ type: 'reset', seq: 0 });
  const [copiedLink, setCopiedLink] = useState(false);
  const [fetchedSharedTree, setFetchedSharedTree] = useState(null);
  const [isLoadingSharedTree, setIsLoadingSharedTree] = useState(false);
  const [hostedUsdzUrl, setHostedUsdzUrl] = useState(null);
  const blobUrlRef = useRef(null);
  const xrOverlayRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const matchedSharedTree = useMemo(() => {
    if (!shareId) return null;
    return (
      savedTrees.find(
        (t) => t.shareId === shareId || t.id === shareId || t.sharedTreeId === shareId
      ) || null
    );
  }, [savedTrees, shareId]);

  useEffect(() => {
    if (!shareId || matchedSharedTree || !isFirebaseConfigured) {
      setIsLoadingSharedTree(false);
      if (!shareId) setFetchedSharedTree(null);
      return undefined;
    }

    let active = true;
    setIsLoadingSharedTree(true);

    getSharedTreeByShareIdOrToken(shareId)
      .then(async (cloudTree) => {
        if (!active || !cloudTree) return;
        let ornaments = Array.isArray(cloudTree.decorations)
          ? cloudTree.decorations
          : [];
        if (ornaments.length === 0 && cloudTree.id) {
          try {
            ornaments = await getTreeOrnaments(cloudTree.id);
          } catch {
            // Keep tree metadata even if subcollection read is restricted
          }
        }
        if (active) {
          setFetchedSharedTree({ ...cloudTree, decorations: ornaments });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingSharedTree(false);
      });

    return () => {
      active = false;
    };
  }, [shareId, matchedSharedTree]);

  useEffect(() => {
    if (shareId || !urlPersonalTreeId) return;
    if (loadedPersonalIdRef.current === urlPersonalTreeId) return;
    loadedPersonalIdRef.current = urlPersonalTreeId;

    const canUseCloudPersonal = Boolean(
      isFirebaseConfigured &&
        authUser?.id &&
        authUser?.emailVerified &&
        !authUser?.isPreviewSession
    );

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

    dispatch(loadCloudPersonalTree(urlPersonalTreeId))
      .unwrap()
      .catch(() => {
        const localSnap = loadPersonalWorkspaceSnapshot(urlPersonalTreeId);
        if (localSnap) {
          dispatch(hydrateTree(localSnap.tree || {}));
          dispatch(hydrateOrnaments(localSnap.ornaments || { items: [], lights: {} }));
          dispatch(hydrateTopper(localSnap.topper || {}));
          dispatch(hydrateEnvironment(localSnap.environment || { preset: 'classic-red' }));
        }
      });
  }, [
    shareId,
    urlPersonalTreeId,
    authUser?.id,
    authUser?.emailVerified,
    authUser?.isPreviewSession,
    dispatch,
  ]);

  const effectiveSharedTree = matchedSharedTree || fetchedSharedTree;
  const effectiveSharedTreeId = effectiveSharedTree?.id || effectiveSharedTree?.sharedTreeId || null;
  const isAuthorizedWishMember = Boolean(
    authUser?.id &&
      authUser?.emailVerified &&
      !authUser?.isPreviewSession &&
      (effectiveSharedTree?.ownerId === authUser.id ||
        effectiveSharedTree?.memberIds?.includes(authUser.id) ||
        effectiveSharedTree?.members?.some((member) => member.id === authUser.id))
  );
  const sharedWishDecorations = useAppSelector((state) =>
    selectWishDecorationsForTree(state, effectiveSharedTreeId)
  );

  useEffect(() => {
    if (
      !effectiveSharedTreeId ||
      !isFirebaseConfigured ||
      !isAuthorizedWishMember
    ) {
      return undefined;
    }

    return subscribeToWishDecorations(
      effectiveSharedTreeId,
      (decorations) => {
        dispatch(setCloudTreeWishDecorations({
          treeId: effectiveSharedTreeId,
          decorations,
        }));
      },
      () => {}
    );
  }, [effectiveSharedTreeId, isAuthorizedWishMember, dispatch]);

  const { serializedConfig, configError } = useMemo(() => {
    try {
      const arSharedTree = effectiveSharedTree
        ? {
            ...effectiveSharedTree,
            wishDecorations: isAuthorizedWishMember ? sharedWishDecorations : [],
          }
        : null;
      const mergedSavedTrees = arSharedTree
        ? [
            ...savedTrees.filter(
              (tree) =>
                tree.id !== arSharedTree.id &&
                tree.sharedTreeId !== arSharedTree.sharedTreeId &&
                tree.shareId !== arSharedTree.shareId
            ),
            arSharedTree,
          ]
        : savedTrees;
      const cfg = serializeTreeForAR(
        {
          tree: treeState,
          ornaments: ornamentsState,
          topper: topperState,
          environment: environmentState,
          savedTrees: { trees: mergedSavedTrees },
        },
        {
          sharedTreeId: shareId || null,
          targetHeightMeters: heightMeters,
        }
      );
      return { serializedConfig: cfg, configError: null };
    } catch (err) {
      return {
        serializedConfig: null,
        configError: normalizeARError(err),
      };
    }
  }, [treeState, ornamentsState, topperState, environmentState, savedTrees, effectiveSharedTree, isAuthorizedWishMember, sharedWishDecorations, shareId, heightMeters]);

  useEffect(() => {
    let active = true;
    detectARCapabilities().then((caps) => {
      if (active) setCapabilities(caps);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const baseAssets = resolveBaseARAssets();
    setAssetStatus('checking');
    setAssetError(null);

    validateAssetAvailability(baseAssets.glbUrl)
      .then(() => {
        if (active) setAssetStatus('ready');
      })
      .catch((err) => {
        if (active) {
          setAssetStatus('error');
          setAssetError(normalizeARError(err));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setHostedUsdzUrl(null);
  }, [serializedConfig, heightMeters]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  const arShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const path = shareId
      ? `/ar/${shareId}`
      : urlPersonalTreeId
        ? `/ar?treeId=${encodeURIComponent(urlPersonalTreeId)}`
        : '/ar';
    return `${window.location.origin}${path}`;
  }, [shareId, urlPersonalTreeId]);

  const assetMode = useMemo(() => {
    if (!serializedConfig || !capabilities) return null;
    return resolveARAssetMode(serializedConfig, capabilities);
  }, [serializedConfig, capabilities]);

  const handleCopyLink = useCallback(async () => {
    if (!arShareUrl) return;
    try {
      await navigator.clipboard.writeText(arShareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setActionError('Unable to copy link automatically. Please copy from the URL bar.');
    }
  }, [arShareUrl]);

  const handleShareTree = useCallback(async () => {
    setActionError(null);
    const targetUrl = shareId ? buildOpenTreeUrl(shareId) : arShareUrl;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: serializedConfig?.groupName || 'Christmas Tree AR Studio',
          text: 'View this Christmas tree in 3D & AR!',
          url: targetUrl,
        });
        return;
      } catch {
        // Fallback to copy if share sheet dismissed or unavailable
      }
    }
    await handleCopyLink();
  }, [arShareUrl, handleCopyLink, serializedConfig?.groupName, shareId]);

  const handleResetPreview = () => {
    setHeightMeters(AR_DEFAULT_HEIGHT_METERS);
    setActionError(null);
    setActionNotice(null);
    setCameraAction((prev) => ({ type: 'reset', seq: prev.seq + 1 }));
  };

  const handleLaunchIOS = async () => {
    if (!serializedConfig) return;
    setIsLaunchingAR(true);
    setActionError(null);
    setActionNotice(null);

    let customGroup = null;
    try {
      const baseAssets = resolveBaseARAssets();
      const baseScene = await loadBaseARScene({ url: baseAssets.glbUrl });
      customGroup = buildExportableARTreeGroup(baseScene, serializedConfig);
      const exported = await exportCustomizedTreeToUSDZ(customGroup, {
        rootScale: IOS_AR_SCALE_FACTOR,
      });

      if (capabilities?.requiresHostedUsdz) {
        const uploaded = await uploadHostedUsdzBlob(exported.blob);
        if (!isMountedRef.current) return;
        setHostedUsdzUrl(uploaded.url);
        setActionNotice(
          'Your customized AR tree is ready. Tap "Open in AR Quick Look" below to launch AR.'
        );
        return;
      }

      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = URL.createObjectURL(exported.blob);

      const res = launchIOSQuickLook({
        usdzUrl: blobUrlRef.current,
        previewImageUrl: baseAssets.previewUrl,
        title: serializedConfig.groupName,
        capabilities,
      });
      setActionNotice(res.instructions);
    } catch (err) {
      setActionError(normalizeARError(err).message);
    } finally {
      if (customGroup) disposeObject3DResources(customGroup);
      setIsLaunchingAR(false);
    }
  };

  const handleLaunchSceneViewer = (allowStaticFallback = false) => {
    if (!serializedConfig) return;
    setActionError(null);
    setActionNotice(null);
    try {
      const baseAssets = resolveBaseARAssets();
      launchAndroidSceneViewer({
        glbUrl: toPublicHttpsUrl(baseAssets.glbUrl),
        serializedConfig,
        allowStaticFallback,
      });
    } catch (err) {
      setActionError(normalizeARError(err).message);
    }
  };

  const handleStartAndroidWebXR = useCallback(async () => {
    setActionError(null);
    setActionNotice(null);

    if (typeof navigator === 'undefined' || !navigator.xr) {
      setActionError(createARError(AR_ERROR_CODES.UNSUPPORTED_DEVICE).message);
      return;
    }

    try {
      const sessionInit = {
        optionalFeatures: ['hit-test', 'dom-overlay', 'local-floor', 'anchors'],
      };
      if (xrOverlayRef.current) {
        sessionInit.domOverlay = { root: xrOverlayRef.current };
      }

      // Request WebXR session directly inside the user click handler to preserve transient user activation
      const sessionPromise = navigator.xr.requestSession('immersive-ar', sessionInit);

      // Unmount ChristmasScene immediately so no dual WebGL canvas competes with WebXR
      setIsWebXRActive(true);

      const session = await sessionPromise;
      if (!isMountedRef.current) {
        await session.end().catch(() => {});
        return;
      }
      setActiveXRSession(session);
    } catch (err) {
      if (isMountedRef.current) {
        setIsWebXRActive(false);
        setActiveXRSession(null);
        setActionError(
          normalizeARError(err, AR_ERROR_CODES.UNSUPPORTED_DEVICE).message
        );
      }
    }
  }, []);

  const handleExitAndroidWebXR = useCallback(() => {
    setActiveXRSession(null);
    setIsWebXRActive(false);
    setActionNotice('AR session ended.');
  }, []);

  // Graceful loading & invalid :shareId handling
  if (shareId && isLoadingSharedTree && !effectiveSharedTree) {
    return (
      <div className="flex min-h-dvh flex-col bg-[#041418] text-[#FAF7F0]">
        <TopNav />
        <main className="mx-auto flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#D6AD43]" />
          <p className="text-xs text-[#F5D78E]">Loading shared Christmas tree for AR...</p>
        </main>
      </div>
    );
  }

  if (shareId && configError) {
    return (
      <div className="flex min-h-dvh flex-col bg-[#041418] text-[#FAF7F0]">
        <TopNav />
        <main className="mx-auto flex flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D6AD43]/35 bg-[#071C16]">
            <TreePine className="h-7 w-7 text-[#D6AD43]" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold">
            AR Tree Not Found
          </h1>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#9EB5AC]">
            {configError.message}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/create"
              className="rounded-xl bg-[#D6AD43] px-4 py-2 text-xs font-semibold text-[#061812] hover:brightness-105"
            >
              Back to Creator
            </Link>
            <Link
              to="/explore"
              className="rounded-xl border border-[#FAF7F0]/20 px-4 py-2 text-xs font-medium text-[#FAF7F0] hover:border-[#D6AD43]/50"
            >
              Explore Trees
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const mode = capabilities?.recommendedMode || 'desktop_qr';
  const backToCreatorPath = effectiveSharedTree
    ? `/create?sharedTreeId=${effectiveSharedTree.sharedTreeId || effectiveSharedTree.id}`
    : urlPersonalTreeId
      ? `/create?treeId=${encodeURIComponent(urlPersonalTreeId)}`
      : '/create';

  const styleLabel = (serializedConfig?.tree?.styleId || 'classic-tree').replace(
    /-tree$/,
    ''
  );

  return (
    <div className="relative flex min-h-dvh flex-col bg-gradient-to-b from-[#041418] via-[#051B18] to-[#031012] text-[#FAF7F0]">
      <TopNav />

      {/* Top Studio Header Bar */}
      <header className="border-b border-[#D6AD43]/20 bg-[#061812]/80 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(backToCreatorPath)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FAF7F0]/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#FAF7F0]/90 transition-colors hover:border-[#D6AD43]/45 hover:text-[#F5D78E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Creator
            </button>

            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6AD43]">
                <Sparkles className="h-3 w-3" />
                Christmas AR Studio
              </div>
              <h1 className="font-editorial text-lg font-semibold leading-tight text-[#FAF7F0] sm:text-xl">
                {serializedConfig?.groupName || 'My Christmas Tree'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetPreview}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FAF7F0]/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-[#FAF7F0]/85 transition-colors hover:border-[#D6AD43]/40"
            >
              <RotateCcw className="h-3 w-3 text-[#D6AD43]" />
              Reset Preview
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#FAF7F0]/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-[#FAF7F0]/85 transition-colors hover:border-[#D6AD43]/40"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3 text-[#D6AD43]" />
                  Copy Link
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleShareTree}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D6AD43] px-3.5 py-1.5 text-[11px] font-semibold text-[#061812] transition-all hover:brightness-105"
            >
              <Share2 className="h-3 w-3" />
              Share Tree
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 p-4 sm:p-6">
        {/* Asset Validation / Loading Banner */}
        {assetStatus === 'checking' && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D6AD43]/25 bg-[#071F19]/85 px-4 py-2.5 text-xs text-[#F5D78E]">
            <Loader2 className="h-4 w-4 animate-spin text-[#D6AD43]" />
            <span>Preparing optimized AR tree assets...</span>
          </div>
        )}

        {assetStatus === 'error' && assetError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-400/35 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <p className="font-semibold">AR Asset Unavailable</p>
              <p className="mt-0.5 text-rose-200/85">{assetError.message}</p>
            </div>
          </div>
        )}

        {/* Preview Area (Desktop QR vs Mobile 3D + Launcher) — unmounted during WebXR to prevent dual WebGL canvases */}
        {isWebXRActive ? (
          <div className="flex h-[48vh] min-h-[320px] items-center justify-center rounded-3xl border border-[#D6AD43]/30 bg-[#041418] text-xs text-[#F5D78E]">
            AR camera session active...
          </div>
        ) : mode === 'desktop_qr' ? (
          <Suspense
            fallback={
              <div className="flex min-h-[360px] items-center justify-center rounded-3xl border border-[#D6AD43]/25 bg-[#041418] text-xs text-[#F5D78E]">
                Loading 3D Preview &amp; QR Handoff...
              </div>
            }
          >
            <DesktopPreview
              sharedTree={effectiveSharedTree}
              serializedConfig={serializedConfig}
              cameraAction={cameraAction}
              arShareUrl={arShareUrl}
              heightMeters={heightMeters}
            />
          </Suspense>
        ) : (
          <div className="relative h-[48vh] min-h-[320px] overflow-hidden rounded-3xl border border-[#D6AD43]/30 bg-[#041418] shadow-[0_24px_64px_rgba(0,0,0,0.55)]">
            <ChristmasScene
              cameraAction={cameraAction}
              sharedTree={effectiveSharedTree}
              readOnly
            />
          </div>
        )}

        {/* Information Panel & Platform Launch Controls */}
        <section className="grid grid-cols-1 gap-5 rounded-3xl border border-[#D6AD43]/25 bg-[#061812]/85 p-5 shadow-xl backdrop-blur-xl lg:grid-cols-12 sm:p-6">
          {/* Tree Metadata & Customization Summary */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/35 bg-[#0B291F] px-3 py-1 text-[10.5px] font-medium text-[#F5D78E]">
                <Smartphone className="h-3 w-3 text-[#D6AD43]" />
                {DEVICE_LABELS[mode] || DEVICE_LABELS.desktop_qr}
              </span>
              <span className="rounded-full border border-[#FAF7F0]/15 bg-white/5 px-2.5 py-1 text-[10.5px] capitalize text-[#FAF7F0]/85">
                {styleLabel} Style
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-[#FAF7F0]/10 bg-[#04120F]/80 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#8BA399]">
                  Ornaments
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#FAF7F0]">
                  {serializedConfig?.ornaments?.length || 0}
                </p>
              </div>
              <div className="rounded-2xl border border-[#FAF7F0]/10 bg-[#04120F]/80 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#8BA399]">
                  Fairy Lights
                </p>
                <p className="mt-1 text-sm font-semibold text-[#F5D78E]">
                  {serializedConfig?.lights?.enabled ? 'On' : 'Off'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#FAF7F0]/10 bg-[#04120F]/80 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#8BA399]">
                  Topper
                </p>
                <p className="mt-1 truncate text-sm font-semibold capitalize text-[#FAF7F0]">
                  {(serializedConfig?.topper?.type || 'none').replace(/-/g, ' ')}
                </p>
              </div>
              <div className="rounded-2xl border border-[#FAF7F0]/10 bg-[#04120F]/80 p-3">
                <p className="text-[10px] uppercase tracking-wider text-[#8BA399]">
                  AR Height
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#F5D78E]">
                  {heightMeters.toFixed(2)} m
                </p>
              </div>
            </div>

            {/* Real-World Indoor Height Presets & Graphics Quality */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9EB5AC]">
                <Ruler className="h-3.5 w-3.5 text-[#D6AD43]" />
                Room Size:
              </span>
              {AR_HEIGHT_PRESETS.map((preset) => {
                const active = Math.abs(heightMeters - preset.meters) < 0.05;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setHeightMeters(preset.meters)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[#D6AD43] text-[#061812]'
                        : 'border border-[#FAF7F0]/15 bg-white/5 text-[#FAF7F0]/80 hover:border-[#D6AD43]/45'
                    }`}
                  >
                    {preset.label} ({preset.meters}m)
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Platform Action */}
          <div className="flex flex-col justify-center gap-3 border-t border-[#FAF7F0]/10 pt-4 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            {mode === 'webxr' && (
              <button
                type="button"
                disabled={assetStatus === 'error'}
                onClick={handleStartAndroidWebXR}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-5 py-3 text-sm font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105 disabled:opacity-50"
              >
                <Box className="h-4 w-4" />
                View in AR
              </button>
            )}

            {mode === 'scene_viewer' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={assetStatus === 'error'}
                  onClick={() => handleLaunchSceneViewer(false)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-5 py-3 text-sm font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105 disabled:opacity-50"
                >
                  <Box className="h-4 w-4" />
                  View in AR (Scene Viewer)
                </button>
                {assetMode?.mode === 'customized_export_limited' && (
                  <button
                    type="button"
                    onClick={() => handleLaunchSceneViewer(true)}
                    className="w-full rounded-xl border border-[#D6AD43]/35 bg-[#0B291F] px-4 py-2 text-[11px] font-medium text-[#F5D78E] hover:bg-[#D6AD43]/15"
                  >
                    Launch Base Tree in Scene Viewer (Without Customizations)
                  </button>
                )}
              </div>
            )}

            {mode === 'quick_look' && (
              <div className="space-y-2.5">
                {capabilities?.requiresHostedUsdz && hostedUsdzUrl ? (
                  <a
                    rel="ar"
                    href={hostedUsdzUrl}
                    className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl border border-[#D6AD43]/60 bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-5 py-2.5 text-sm font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
                  >
                    <img
                      src={resolveBaseARAssets().previewUrl}
                      alt={serializedConfig?.groupName || 'Christmas Tree AR'}
                      className="h-9 w-9 rounded-lg object-contain"
                    />
                    <span>Open in AR Quick Look</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={isLaunchingAR || assetStatus === 'error'}
                    onClick={handleLaunchIOS}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-5 py-3 text-sm font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105 disabled:opacity-50"
                  >
                    {isLaunchingAR ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {capabilities?.requiresHostedUsdz
                          ? 'Preparing Hosted AR Model...'
                          : 'Preparing Apple AR Quick Look...'}
                      </>
                    ) : (
                      <>
                        <Box className="h-4 w-4" />
                        {capabilities?.requiresHostedUsdz
                          ? 'Prepare AR View'
                          : 'View in AR'}
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {mode === 'desktop_qr' && (
              <div className="rounded-2xl border border-[#D6AD43]/25 bg-[#04120F]/90 p-4 text-center">
                <p className="text-xs font-semibold text-[#F5D78E]">
                  Scan QR to View in Your Room
                </p>
                <p className="mt-1 text-[11px] text-[#9EB5AC]">
                  Desktop browsers display the interactive 3D preview. Scan the QR code above on iPhone, iPad, or Android to launch AR.
                </p>
              </div>
            )}

            {mode === 'unsupported' && (
              <div className="rounded-2xl border border-amber-400/30 bg-amber-950/40 p-4 text-xs text-amber-100">
                Your current browser does not support mobile AR launch. Open this link in Safari on iOS or Chrome on Android.
              </div>
            )}

            {actionNotice && (
              <p className="rounded-xl border border-emerald-400/30 bg-emerald-950/50 px-3.5 py-2 text-[11.5px] text-emerald-200">
                {actionNotice}
              </p>
            )}
            {actionError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/30 bg-rose-950/50 px-3.5 py-2 text-[11.5px] text-rose-200"
              >
                {actionError}
              </p>
            )}
          </div>
        </section>
      </main>

      {/* Dedicated WebXR DOM overlay root containing only AR controls (never wraps WebGL Canvas) */}
      <div
        ref={xrOverlayRef}
        className={
          isWebXRActive
            ? 'pointer-events-none fixed inset-0 z-[110] touch-none select-none'
            : 'pointer-events-none fixed inset-0 -z-50 opacity-0'
        }
      />

      {isWebXRActive && activeXRSession && serializedConfig && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#041418]/90 text-xs text-[#F5D78E]">
              Starting WebXR AR Studio...
            </div>
          }
        >
          <AndroidWebXR
            serializedConfig={serializedConfig}
            xrSession={activeXRSession}
            overlayContainer={xrOverlayRef.current}
            onExit={handleExitAndroidWebXR}
          />
        </Suspense>
      )}
    </div>
  );
}
