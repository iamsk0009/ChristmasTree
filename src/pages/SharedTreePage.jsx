import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Eye,
  Heart,
  Lock,
  LogIn,
  LogOut,
  RotateCcw,
  Sparkles,
  TreePine,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../features/auth/authSlice';
import {
  leaveCloudSharedTree,
  removeWishOrnament,
  selectSavedTrees,
  setActiveSharedTree,
  setCloudTreeContributions,
  setCloudTreeMembers,
  setCloudTreeOrnaments,
  upsertCloudSharedTree,
} from '../features/savedTrees/savedTreesSlice';
import { isFirebaseConfigured } from '../services/firebase/firebase';
import { trackEvent } from '../services/analytics';
import {
  getSharedTreeByShareIdOrToken,
  serializeSharedTreeForRedux,
  subscribeToTree,
  subscribeToTreeMembers,
} from '../services/firebase/treeService';
import {
  getPublicLeaderboardOrnaments,
  subscribeToTreeContributions,
  subscribeToTreeOrnaments,
} from '../services/firebase/ornamentService';
import {
  deleteCloudWish,
  deleteWish,
  makeSelectAuthorizedTreeWishes,
  selectWishDecorationsForTree,
  setCloudTreeWishDecorations,
  setCloudTreeWishDecorationsError,
  setCloudTreeWishes,
  setCloudTreeWishesError,
  selectWishCountForTree,
} from '../features/wishes/wishesSlice';
import {
  subscribeToTreeWishes,
  subscribeToWishDecorations,
} from '../services/firebase/wishService';
import { getNextChristmasRevealAt } from '../utils/christmasReveal';
import { useWishRevealClock } from '../hooks/useWishRevealClock';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';
import { canViewTreeWishes } from '../utils/wishHelpers';
import {
  captureShareTreeWebP,
  getSharedPreviewKey,
  saveShareTreePreview,
} from '../services/sharePreviewService';
import { saveCloudTreePreview } from '../services/firebase/treePreviewService';
import TopNav from '../components/ui/TopNav';
import ChristmasScene from '../components/canvas/ChristmasScene';
import LoadingScreen from '../components/ui/LoadingScreen';
import WishCard from '../components/wishes/WishCard';
import WishDetailModal from '../components/wishes/WishDetailModal';
import WishEditor from '../components/wishes/WishEditor';
import ARLaunchButton from '../features/ar-studio/components/ARLaunchButton';

export default function SharedTreePage() {
  const { shareId } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const trackedViewTreeIdRef = useRef(null);

  const trees = useAppSelector(selectSavedTrees);
  const tree = useMemo(
    () =>
      trees.find(
        (t) => t.shareId === shareId || t.id === shareId || t.sharedTreeId === shareId
      ) || null,
    [trees, shareId]
  );

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const authUser = useAppSelector(selectCurrentUser);
  const currentUser = authUser || { id: null, name: 'Guest' };
  const isMember = useMemo(
    () => Boolean(isAuthenticated && canViewTreeWishes(tree, currentUser.id)),
    [isAuthenticated, tree, currentUser.id]
  );
  const hasUsedContributionSlot = useMemo(() => {
    if (!tree || !isAuthenticated || !currentUser.id) return false;
    const used = Array.isArray(tree.usedContributionUserIds)
      ? tree.usedContributionUserIds
      : tree.contributors || [];
    return used.includes(currentUser.id) || (tree.contributors || []).includes(currentUser.id);
  }, [tree, isAuthenticated, currentUser.id]);

  const selectAuthorizedWishes = useMemo(makeSelectAuthorizedTreeWishes, []);
  const revealNow = useWishRevealClock();
  const authorizedWishes = useAppSelector((state) =>
    selectAuthorizedWishes(state, tree, currentUser.id, revealNow)
  );
  const wishCount = useAppSelector((state) => selectWishCountForTree(state, tree));

  const [isSceneReady, setIsSceneReady] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [isLoadingCloudTree, setIsLoadingCloudTree] = useState(false);
  const rendererGetterRef = useRef(null);
  const lastCapturedSigRef = useRef(null);

  const previewSignature = useMemo(() => {
    if (!tree) return null;
    return JSON.stringify({
      id: tree.id || tree.sharedTreeId,
      updatedAt: tree.updatedAt || null,
      themeId: tree.themeId || null,
      cfg: tree.treeConfiguration || null,
      decs: (tree.decorations || []).length,
      wishes: (tree.wishDecorations || []).length,
      topper: tree.topper?.type || null,
      topperColor: tree.topper?.color || null,
      topperScale: tree.topper?.scale || null,
      lights: Boolean(tree.lighting?.enabled),
      lightsPreset: tree.lighting?.preset || null,
    });
  }, [tree]);

  useEffect(() => {
    if (!isSceneReady || !tree || !previewSignature || !rendererGetterRef.current) {
      return undefined;
    }
    if (lastCapturedSigRef.current === previewSignature) return undefined;

    const previewKey = getSharedPreviewKey(tree);
    if (!previewKey) return undefined;

    let active = true;
    const timer = window.setTimeout(() => {
      if (!active || !rendererGetterRef.current) return;
      captureShareTreeWebP(rendererGetterRef.current()).then((captured) => {
        if (!active || !captured) return;
        lastCapturedSigRef.current = previewSignature;
        const version = Number(tree.previewVersion || 1);
        saveShareTreePreview(previewKey, captured, {
          previewVersion: version,
          ownerId: tree.ownerId || null,
        });
        const canOwnerSeedCloud = Boolean(
          isFirebaseConfigured &&
            isAuthenticated &&
            authUser?.id &&
            authUser?.emailVerified &&
            !authUser?.isPreviewSession &&
            tree.ownerId === authUser.id &&
            !tree.previewVersion
        );
        if (canOwnerSeedCloud && (tree.id || tree.sharedTreeId)) {
          saveCloudTreePreview({
            treeId: tree.id || tree.sharedTreeId,
            ownerId: authUser.id,
            isShared: true,
            blob: captured.blob,
            width: captured.width,
            height: captured.height,
            previewVersion: 1,
          }).catch(() => {});
        }
      });
    }, 500);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isSceneReady, tree, previewSignature]);
  const [cloudAccessDenied, setCloudAccessDenied] = useState(false);
  const [isLeavingGroup, setIsLeavingGroup] = useState(false);
  const [cameraAction, setCameraAction] = useState({ type: 'reset', seq: 0 });
  const [visitorRotationY, setVisitorRotationY] = useState(null);
  const [isWishEditorOpen, setIsWishEditorOpen] = useState(false);
  const [editingWish, setEditingWish] = useState(null);
  const [selectedWish, setSelectedWish] = useState(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !shareId) return undefined;
    let active = true;
    setCloudAccessDenied(false);
    if (!tree) setIsLoadingCloudTree(true);

    getSharedTreeByShareIdOrToken(shareId)
      .then((cloudTree) => {
        if (!active) return;
        if (cloudTree) {
          dispatch(upsertCloudSharedTree(cloudTree));
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.code === 'permission-denied') {
          setCloudAccessDenied(true);
        }
      })
      .finally(() => {
        if (active) setIsLoadingCloudTree(false);
      });

    return () => {
      active = false;
    };
  }, [shareId, tree?.id, dispatch]);

  useEffect(() => {
    if (!tree?.id) return;
    if (trackedViewTreeIdRef.current === tree.id) return;
    trackedViewTreeIdRef.current = tree.id;
    trackEvent('view_shared_tree', {
      tree_type: 'shared',
      visibility: tree.visibility === 'public' ? 'public' : 'private',
    });
  }, [tree?.id, tree?.visibility]);

  useEffect(() => {
    if (!isFirebaseConfigured || !tree?.id) return undefined;
    const treeId = tree.id;

    if (!isMember) {
      if (!tree.isPublicProjection) return undefined;
      let active = true;
      getPublicLeaderboardOrnaments(treeId)
        .then((ornaments) => {
          if (active && Array.isArray(ornaments)) {
            dispatch(setCloudTreeOrnaments({ treeId, ornaments }));
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }

    const unsubTree = subscribeToTree(
      treeId,
      (docTree) => {
        if (docTree) {
          dispatch(
            upsertCloudSharedTree(serializeSharedTreeForRedux(docTree.id, docTree))
          );
        }
      },
      () => {}
    );

    const unsubMembers = subscribeToTreeMembers(
      treeId,
      (members) => {
        if (Array.isArray(members) && members.length > 0) {
          dispatch(setCloudTreeMembers({ treeId, members }));
        }
      },
      () => {}
    );

    const unsubOrnaments = subscribeToTreeOrnaments(
      treeId,
      (ornaments) => {
        if (Array.isArray(ornaments)) {
          dispatch(setCloudTreeOrnaments({ treeId, ornaments }));
        }
      },
      () => {}
    );

    const unsubContributions = subscribeToTreeContributions(
      treeId,
      (contributions) => {
        if (Array.isArray(contributions)) {
          dispatch(setCloudTreeContributions({ treeId, contributions }));
        }
      },
      () => {}
    );

    return () => {
      unsubTree();
      unsubMembers();
      unsubOrnaments();
      unsubContributions();
    };
  }, [tree?.id, tree?.isPublicProjection, isMember, dispatch]);

  const useCloudWishes = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      currentUser?.id &&
      !currentUser?.isPreviewSession
  );

  useEffect(() => {
    if (!useCloudWishes || !tree?.id || !isMember) return undefined;
    const treeId = tree.id;
    const unsubWishes = subscribeToTreeWishes(
      treeId,
      (wishes) => {
        dispatch(setCloudTreeWishes({ treeId, wishes }));
      },
      (err) => {
        dispatch(
          setCloudTreeWishesError({
            treeId,
            message: err?.message || 'Could not sync wishes.',
          })
        );
      },
      { uid: currentUser.id }
    );
    const unsubWishDecorations = subscribeToWishDecorations(
      treeId,
      (decorations) => {
        dispatch(setCloudTreeWishDecorations({ treeId, decorations }));
      },
      (err) => {
        dispatch(
          setCloudTreeWishDecorationsError({
            treeId,
            message: err?.message || 'Could not sync wish keepsakes.',
          })
        );
      }
    );
    return () => {
      unsubWishes();
      unsubWishDecorations();
    };
  }, [useCloudWishes, tree?.id, isMember, currentUser?.id, dispatch]);

  const handleSceneReady = useCallback(() => setIsSceneReady(true), []);
  const handleSceneError = useCallback((msg) => setLoadError(msg), []);
  const handleCloseWishEditor = useCallback(() => {
    setIsWishEditorOpen(false);
    setEditingWish(null);
  }, []);

  const displayTree = useMemo(() => {
    if (!tree) return null;
    if (visitorRotationY === null) return tree;
    return {
      ...tree,
      treeConfiguration: {
        ...(tree.treeConfiguration || {}),
        rotationY: visitorRotationY,
      },
    };
  }, [tree, visitorRotationY]);

  const contributorNames = useMemo(() => {
    if (!tree) return [];
    const names = new Set();
    if (tree.ownerName) names.add(tree.ownerName);
    (tree.members || []).forEach((m) => {
      if (m?.name) names.add(m.name);
    });
    (tree.decorations || []).forEach((d) => {
      if (d?.contributorName) names.add(d.contributorName);
    });
    return Array.from(names);
  }, [tree]);

  const wishDecorations = useAppSelector((state) =>
    selectWishDecorationsForTree(state, tree?.sharedTreeId || tree?.id || null)
  );

  const handleSelectWishById = useCallback(
    (wishId) => {
      if (!isMember || !wishId) return;
      const found = authorizedWishes.find((w) => w.id === wishId);
      if (found) {
        setSelectedWish(found);
        return;
      }
      const meta = wishDecorations.find((wd) => (wd.wishId || wd.id) === wishId);
      if (!meta) return;
      setSelectedWish({
        id: meta.wishId || meta.id,
        treeId: meta.treeId || tree?.id,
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
    [isMember, authorizedWishes, wishDecorations, tree?.id]
  );

  if (isLoadingCloudTree && !tree) {
    return (
      <div className="flex min-h-dvh flex-col bg-[#041418] text-[#F7F3E9]">
        <TopNav />
        <main className="mx-auto flex flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D6AD43]/25 border-t-[#D6AD43]" />
          <p className="mt-3 text-xs text-[#F5D78E]/80">Loading shared Christmas tree...</p>
        </main>
      </div>
    );
  }

  if (!tree) {
    return (
      <div className="flex min-h-dvh flex-col bg-[#041418] text-[#F7F3E9]">
        <TopNav />
        <main className="mx-auto flex flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D6AD43]/30 bg-[#071C16]">
            {cloudAccessDenied ? (
              <Lock className="h-7 w-7 text-[#D6AD43]" />
            ) : (
              <TreePine className="h-7 w-7 text-[#D6AD43]" />
            )}
          </div>
          <h1 className="font-editorial text-2xl font-semibold">
            {cloudAccessDenied ? 'Private Shared Tree' : 'Shared Tree Not Found'}
          </h1>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#8BA399]">
            {cloudAccessDenied
              ? isAuthenticated
                ? 'This shared Christmas tree is private. Join this tree with your invitation to view and contribute.'
                : 'This shared Christmas tree is private. Sign in with your verified account to view or join it.'
              : 'This holiday tree link may have expired or been removed.'}
          </p>
          <div className="mt-6 flex gap-3">
            {cloudAccessDenied && !isAuthenticated && (
              <Link
                to="/login"
                state={{ from: `/tree/${shareId}`, authRequired: true }}
                className="rounded-xl bg-[#D6AD43] px-4 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
              >
                Sign In
              </Link>
            )}
            {cloudAccessDenied && isAuthenticated && (
              <Link
                to={`/join/${shareId}`}
                className="rounded-xl bg-[#D6AD43] px-4 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
              >
                Join This Tree
              </Link>
            )}
            <Link
              to="/explore"
              className="rounded-xl border border-[#F7F3E9]/20 px-4 py-2 text-xs font-medium text-[#F7F3E9] hover:border-[#D6AD43]/50"
            >
              Explore Trees
            </Link>
            {!cloudAccessDenied && (
              <Link
                to="/select-tree"
                className="rounded-xl bg-[#D6AD43] px-4 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
              >
                Create My Tree
              </Link>
            )}
          </div>
        </main>
      </div>
    );
  }

  const handleOpenCreateWish = () => {
    setEditingWish(null);
    setIsWishEditorOpen(true);
  };

  const handleEditWish = (wish) => {
    setEditingWish(wish);
    setIsWishEditorOpen(true);
  };

  const handleDeleteWish = async (wishId) => {
    if (useCloudWishes && tree?.id) {
      try {
        await dispatch(deleteCloudWish({ treeId: tree.id, wishId })).unwrap();
      } catch {
        return;
      }
    } else {
      dispatch(deleteWish({ id: wishId, actorId: currentUser.id }));
    }
    dispatch(
      removeWishOrnament({
        sharedTreeId: tree.sharedTreeId || tree.id,
        wishId,
      })
    );
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#041418] text-[#F7F3E9] lg:h-dvh lg:overflow-hidden">
      <LoadingScreen isReady={isSceneReady} error={loadError} />
      <TopNav />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left/Main: Interactive 3D Shared Tree */}
        <div className="relative h-[52vh] min-h-[340px] w-full shrink-0 lg:h-full lg:flex-1">
          <ChristmasScene
            onReady={handleSceneReady}
            onError={handleSceneError}
            onRendererReady={(getter) => {
              rendererGetterRef.current = getter;
            }}
            cameraAction={cameraAction}
            sharedTree={displayTree}
            onReadOnlyRotate={setVisitorRotationY}
            onSelectWish={handleSelectWishById}
            autoRotate
            readOnly
          />

          {/* Camera Reset / Front Controls */}
          <div className="pointer-events-auto absolute left-3 top-3 z-20 flex items-center gap-1 rounded-full border border-[#D6AD43]/25 bg-[#061812]/85 p-1 shadow-lg backdrop-blur-xl">
            <button
              type="button"
              onClick={() => setCameraAction((p) => ({ type: 'reset', seq: p.seq + 1 }))}
              className="flex h-7 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-medium text-[#F7F3E9]/85 transition-colors hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3 text-[#D6AD43]" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => setCameraAction((p) => ({ type: 'front', seq: p.seq + 1 }))}
              className="flex h-7 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-medium text-[#F7F3E9]/85 transition-colors hover:bg-white/10"
            >
              <Eye className="h-3 w-3 text-[#D6AD43]" />
              <span>Front</span>
            </button>
          </div>

          {/* Drag Hint Pill */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 max-w-[calc(100%-24px)] -translate-x-1/2 rounded-full border border-[#D6AD43]/25 bg-[#061812]/80 px-3 py-1 text-center text-[10.5px] text-[#F5D78E] backdrop-blur-md">
            Drag horizontally to rotate tree · Scroll to zoom
          </div>
        </div>

        {/* Right/Bottom: Shared Tree Info & Wishes Panel */}
        <aside className="flex min-h-0 flex-1 flex-col border-t border-[#D6AD43]/20 bg-[#071C16]/95 lg:w-[400px] lg:flex-none lg:border-l lg:border-t-0 xl:w-[430px]">
          <div className="ct-scroll flex-1 space-y-5 overflow-y-auto p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {/* Tree Header */}
            <div className="border-b border-[#F7F3E9]/10 pb-4">
              <div className="mb-1.5 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]">
                <Sparkles className="h-3.5 w-3.5" />
                Shared Christmas Tree
              </div>
              <h1 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
                {tree.groupName}
              </h1>
              <p className="mt-1 text-xs text-[#8BA399]">
                Hosted by <strong className="text-[#F7F3E9]">{tree.ownerName}</strong>
                {tree.themeLabel ? ` · ${tree.themeLabel}` : ''}
              </p>

              {/* Stats & Actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/30 bg-[#D6AD43]/10 px-3 py-1 text-[11px] font-medium text-[#F5D78E]">
                  <Heart className="h-3 w-3 text-[#D6AD43]" />
                  {isMember
                    ? `${wishCount} ${wishCount === 1 ? 'Wish' : 'Wishes'}`
                    : 'Members-Only Wishes'}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F7F3E9]/12 bg-white/5 px-3 py-1 text-[11px] text-[#F7F3E9]/85">
                  <Users className="h-3 w-3 text-[#D6AD43]" />
                  {contributorNames.length} Contributors
                </span>
              </div>

              {/* Primary Decorate CTA */}
              <div className="mt-4">
                {!isAuthenticated ? (
                  <Link
                    to="/login"
                    state={{
                      from: `/create?sharedTreeId=${encodeURIComponent(tree.shareId || tree.id)}`,
                      authRequired: true,
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] px-4 py-2.5 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
                  >
                    <LogIn className="h-4 w-4" />
                    Sign In to Decorate
                  </Link>
                ) : !isMember ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/join/${tree.shareId || tree.id}`)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] px-4 py-2.5 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
                  >
                    <UserPlus className="h-4 w-4" />
                    Join Tree
                  </button>
                ) : !hasUsedContributionSlot ? (
                  <button
                    type="button"
                    onClick={() => {
                      dispatch(setActiveSharedTree(tree.id));
                      navigate(
                        `/create?sharedTreeId=${encodeURIComponent(tree.shareId || tree.id)}`
                      );
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D6AD43] to-[#E6C35C] px-4 py-2.5 text-xs font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
                  >
                    <Sparkles className="h-4 w-4" />
                    Decorate This Tree
                  </button>
                ) : (
                  <div className="rounded-xl border border-[#D6AD43]/30 bg-[#D6AD43]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#F5D78E]">
                    You&apos;ve already decorated this tree! Invite friends to add theirs.
                  </div>
                )}
              </div>

              {/* Secondary Actions */}
              <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
                {isMember ? (
                  <button
                    type="button"
                    onClick={handleOpenCreateWish}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D6AD43]/40 bg-[#D6AD43]/15 px-4 py-2.5 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#D6AD43]/25"
                  >
                    <Heart className="h-4 w-4 text-[#D6AD43]" />
                    Leave a Wish
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(`/join/${tree.shareId || tree.id}`)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#D6AD43]/40 bg-[#D6AD43]/15 px-4 py-2.5 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#D6AD43]/25"
                  >
                    <UserPlus className="h-4 w-4 text-[#D6AD43]" />
                    Join Group to Leave a Wish
                  </button>
                )}

                <Link
                  to="/select-tree"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F7F3E9]/20 bg-white/5 px-4 py-2.5 text-xs font-semibold text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/45 hover:bg-white/10"
                >
                  <TreePine className="h-4 w-4 text-[#D6AD43]" />
                  Create My Tree
                </Link>
              </div>
              <div className="mt-2.5">
                <ARLaunchButton sharedTree={tree} className="w-full min-h-[40px]" />
              </div>
              {isMember &&
                tree.ownerId !== currentUser.id &&
                isFirebaseConfigured &&
                !currentUser.isPreview && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      disabled={isLeavingGroup}
                      onClick={async () => {
                        setIsLeavingGroup(true);
                        try {
                          await dispatch(
                            leaveCloudSharedTree({
                              treeId: tree.id,
                              memberUid: currentUser.id,
                            })
                          ).unwrap();
                          navigate('/my-trees');
                        } catch {
                          setIsLeavingGroup(false);
                        }
                      }}
                      className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-200 transition-colors hover:bg-rose-500/20 disabled:opacity-60"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {isLeavingGroup ? 'Leaving Group...' : 'Leave Shared Tree'}
                    </button>
                  </div>
                )}
            </div>

            {/* Contributors */}
            <div>
              <h2 className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]">
                Friends &amp; Contributors
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {contributorNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-full border border-[#F7F3E9]/12 bg-[#051816]/80 px-2.5 py-1 text-[11px] text-[#F7F3E9]/85"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>

            {/* Wishes Collection (Members Only) */}
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#D6AD43]">
                  {isMember ? `Christmas Wishes (${wishCount})` : 'Christmas Wishes'}
                </h2>
                <span className="text-[10.5px] text-[#8BA399]">
                  Reveals Dec 25
                </span>
              </div>

              {!isMember ? (
                <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100/90">
                  <div className="mb-1.5 flex items-center gap-2 font-semibold text-[#F5D78E]">
                    <Lock className="h-4 w-4 text-[#D6AD43]" />
                    Friends Group Privacy
                  </div>
                  <p className="text-[11.5px] text-[#F7F3E9]/80">
                    Only accepted members of <strong>{tree.groupName}</strong> can
                    view or submit Christmas wishes.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(`/join/${tree.shareId || tree.id}`)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#D6AD43] px-3 py-1.5 text-[11px] font-semibold text-[#061812] hover:bg-[#E7C66E]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Join Friends Group
                  </button>
                </div>
              ) : authorizedWishes.length === 0 ? (
                <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#051816]/70 p-5 text-center">
                  <p className="text-xs text-[#8BA399]">
                    No wishes yet. Be the first friend to leave a sealed holiday
                    wish for {tree.ownerName}!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {authorizedWishes.map((wish) => (
                    <WishCard
                      key={wish.id}
                      wish={wish}
                      currentUserId={currentUser.id}
                      onOpen={setSelectedWish}
                      onEdit={handleEditWish}
                      onDelete={handleDeleteWish}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Text Wish Creation Studio */}
      {isMember && (
        <>
          <WishEditor
            isOpen={isWishEditorOpen}
            sharedTree={tree}
            currentUser={currentUser}
            wishCount={wishCount}
            editingWish={editingWish}
            onClose={handleCloseWishEditor}
          />
          <WishDetailModal
            wish={selectedWish}
            onClose={() => setSelectedWish(null)}
          />
        </>
      )}
    </div>
  );
}
