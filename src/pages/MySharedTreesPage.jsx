import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  Gift,
  Globe,
  Lock,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  TreePine,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  addGroupContribution,
  addSharedTree,
  createCloudSharedTree,
  deleteCloudSharedTree,
  deleteSharedTree,
  duplicateSharedTree,
  renameCloudSharedTree,
  renameSharedTree,
  selectSavedTrees,
  setActiveSharedTree,
  toggleCloudTreeVisibility,
  toggleTreeVisibility,
} from '../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../features/auth/authSlice';
import { isFirebaseConfigured } from '../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';
import { setEnvironmentPreset } from '../features/environment/environmentSlice';
import { setTreeColor } from '../features/tree/treeSlice';
import villageBg from '../assets/backgrounds/christmas-village-2.webp';
import TopNav from '../components/ui/TopNav';
import FestiveToast from '../components/ui/FestiveToast';
import LandingFooter from '../components/landing/LandingFooter';
import ShareTreePanel from '../components/shared/ShareTreePanel';
import TreePreviewImage from '../components/shared/TreePreviewImage';
import LeaderboardOptInToggle from '../components/shared/LeaderboardOptInToggle';
import PersonalCloudTreesSection from '../components/personal/PersonalCloudTreesSection';
import {
  deleteShareTreePreview,
  getSharedPreviewKey,
} from '../services/sharePreviewService';

export default function MySharedTreesPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const trees = useAppSelector(selectSavedTrees);
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const useCloudShared = Boolean(
    isFirebaseConfigured && isAuthenticated && authUser?.id && !authUser?.isPreview
  );
  const currentUserId = authUser?.id || SIMULATED_CURRENT_USER.id;
  const currentUserName = authUser?.name || SIMULATED_CURRENT_USER.name;

  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'created' | 'decorated' | 'joined'
  const [filter, setFilter] = useState('all'); // 'all' | 'private' | 'public'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'friends' | 'name'
  const [openMenuId, setOpenMenuId] = useState(null);
  const [shareTargetId, setShareTargetId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const [festiveToast, setFestiveToast] = useState(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState(null); // { id, name }
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, groupName }
  const toastTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setCreateModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const shareTargetTree = useMemo(
    () => trees.find((t) => t.id === shareTargetId) || null,
    [trees, shareTargetId]
  );

  const [newGroupName, setNewGroupName] = useState('');
  const [newThemeId, setNewThemeId] = useState('classic-red');
  const [newVisibility, setNewVisibility] = useState('private');

  // Only trees owned, decorated, or joined by the current user (exclude unrelated seeded trees)
  const userTrees = useMemo(() => {
    return trees.filter((t) => {
      const isOwner = t.ownerId === currentUserId;
      const isContributor = (t.contributors || []).includes(currentUserId);
      const isMember = (t.members || []).some((m) => m.id === currentUserId);
      return isOwner || isContributor || isMember;
    });
  }, [trees, currentUserId]);

  const stats = useMemo(() => {
    const totalTrees = userTrees.length;
    const createdCount = userTrees.filter((t) => t.ownerId === currentUserId).length;
    const decoratedCount = userTrees.filter((t) =>
      (t.contributors || []).includes(currentUserId)
    ).length;
    const joinedNotDecoratedCount = userTrees.filter((t) => {
      const isOwner = t.ownerId === currentUserId;
      const isContributor = (t.contributors || []).includes(currentUserId);
      const isMember = (t.members || []).some((m) => m.id === currentUserId);
      return !isOwner && isMember && !isContributor;
    }).length;

    const uniqueFriends = new Set();
    let totalDecorations = 0;
    for (const t of userTrees) {
      totalDecorations += t.decorations?.length || 0;
      (t.contributors || []).forEach((id) => uniqueFriends.add(id));
    }

    const publicCount = userTrees.filter((t) => t.visibility === 'public').length;
    const privateCount = userTrees.filter((t) => t.visibility === 'private').length;
    return {
      totalTrees,
      createdCount,
      decoratedCount,
      joinedNotDecoratedCount,
      totalFriends: uniqueFriends.size,
      totalDecorations,
      publishedCount: publicCount,
      privateCount,
      publicCount,
    };
  }, [userTrees, currentUserId]);

  const filteredTrees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = userTrees.filter((t) => {
      const isOwner = t.ownerId === currentUserId;
      const isContributor = (t.contributors || []).includes(currentUserId);
      const isMember = (t.members || []).some((m) => m.id === currentUserId);

      if (roleFilter === 'created' && !isOwner) return false;
      if (roleFilter === 'decorated' && !isContributor) return false;
      if (roleFilter === 'joined' && (isOwner || !isMember || isContributor)) return false;

      if (filter !== 'all' && t.visibility !== filter) return false;
      if (
        q &&
        !t.groupName.toLowerCase().includes(q) &&
        !t.themeLabel.toLowerCase().includes(q) &&
        !t.ownerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'friends') {
      return [...list].sort(
        (a, b) => (b.contributors?.length || 0) - (a.contributors?.length || 0)
      );
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.groupName.localeCompare(b.groupName));
    }
    return [...list].sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
  }, [userTrees, currentUserId, roleFilter, filter, searchQuery, sortBy]);

  const showToast = (msg) => {
    setToastMsg(msg);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 2500);
  };

  const handleOpenTree = (tree) => {
    dispatch(setActiveSharedTree(tree.id));
    navigate(`/create?sharedTreeId=${encodeURIComponent(tree.id)}`);
  };

  const handleInviteFriends = (tree) => {
    setOpenMenuId(null);
    setShareTargetId(tree.id);
  };

  const handleDemoContribution = (tree) => {
    const nextIdx = (tree.decorations?.length || 0) + 1;
    const angle = (nextIdx * 1.4) % (Math.PI * 2);
    const y = 1.1 + ((nextIdx * 0.35) % 2.1);
    const t = Math.min(1, Math.max(0, (y - 0.6) / (4.15 - 0.6)));
    const r = Math.max(0.22, Math.pow(1 - t, 0.82) * 1.38 * 0.96);

    dispatch(
      addGroupContribution({
        sharedTreeId: tree.sharedTreeId || tree.id,
        decoration: {
          decorationId: `${tree.id}-dec-${Date.now()}`,
          contributorId: `${tree.id}-demo-user-${nextIdx}`,
          contributorName: `Friend #${nextIdx}`,
          decorationType: 'bauble',
          color: '#D92626',
          position: [
            Number((Math.cos(angle) * r).toFixed(3)),
            Number(y.toFixed(3)),
            Number((Math.sin(angle) * r).toFixed(3)),
          ],
          rotation: [0, 0, 0],
          scale: 0.17,
        },
      })
    );
    setOpenMenuId(null);
    showToast(`Added 1 friend ornament to "${tree.groupName}"`);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    const themeLabels = {
      'classic-red': 'Classic Red & Gold',
      'winter-snow': 'Frosted Silver',
      'golden-glow': 'Elegant Gold',
      'candy-land': 'Candy Land',
    };
    const resolvedLabel = themeLabels[newThemeId] || 'Classic Red & Gold';

    if (useCloudShared) {
      try {
        await dispatch(
          createCloudSharedTree({
            ownerId: currentUserId,
            ownerName: currentUserName,
            ownerEmail: authUser?.email || null,
            groupName: newGroupName,
            themeId: newThemeId,
            themeLabel: resolvedLabel,
            visibility: newVisibility,
          })
        ).unwrap();
      } catch (err) {
        showToast(typeof err === 'string' ? err : err?.message || 'Could not create shared tree.');
        return;
      }
    } else {
      dispatch(
        addSharedTree({
          groupName: newGroupName,
          themeId: newThemeId,
          themeLabel: resolvedLabel,
          visibility: newVisibility,
          decorations: [],
          topper: { type: 'none', color: '#FFD700', scale: 1 },
        })
      );
    }
    setNewGroupName('');
    setCreateModalOpen(false);
    setFestiveToast({
      title: 'Your Christmas tree is ready!',
      message:
        'Your tree has been created! Add your decoration and invite friends to make it magical together. 🎄',
    });
  };

  return (
    <div className="min-h-dvh w-full overflow-x-clip bg-[#031214] text-[#F7F3E9]">
      <TopNav />

      {/* Hero Header Banner */}
      <section className="relative overflow-hidden border-b border-[#D6AD43]/15 py-12 sm:py-16">
        <img
          src={villageBg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center opacity-30"
          draggable={false}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#061812]/80 via-[#031214]/75 to-[#031214]" />

        <div className="relative z-10 mx-auto max-w-7xl px-5 text-center sm:px-8">
          <div className="flex items-center justify-center gap-3">
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#D6AD43]/60 sm:w-14" />
            <p className="text-[10.5px] font-semibold tracking-[0.26em] uppercase text-[#D6AD43]">
              Your Christmas Community
            </p>
            <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#D6AD43]/60 sm:w-14" />
          </div>

          <h1 className="mt-3 font-editorial text-4xl font-semibold tracking-tight text-[#F7F3E9] sm:text-5xl">
            My Shared Trees
          </h1>
          <p className="mx-auto mt-2.5 max-w-xl text-sm text-[#F7F3E9]/70">
            Create magical Christmas memories together. Every friend adds one
            special decoration.
          </p>

          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-7 py-2.5 text-xs font-semibold tracking-wide text-[#071C16] shadow-[0_8px_24px_rgba(214,173,67,0.35)] transition-all hover:scale-[1.03] hover:brightness-105 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Create Shared Tree</span>
          </button>

          {/* 4 Summary Stat Cards */}
          <div className="mt-10 grid grid-cols-1 gap-3.5 min-[380px]:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {[
              {
                label: 'Total Shared Trees',
                value: stats.totalTrees,
                Icon: TreePine,
              },
              {
                label: 'Total Friends',
                value: stats.totalFriends,
                Icon: Users,
              },
              {
                label: 'Decorations Added',
                value: stats.totalDecorations,
                Icon: Gift,
              },
              {
                label: 'Trees Published',
                value: stats.publishedCount,
                Icon: Sparkles,
              },
            ].map(({ label, value, Icon }) => (
              <div
                key={label}
                className="flex items-center gap-3.5 rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/80 px-4 py-4 text-left backdrop-blur-md sm:px-5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D6AD43]/25 bg-[#0B291F] text-[#D6AD43]">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <p className="font-editorial text-2xl font-semibold leading-none text-[#F7F3E9] sm:text-3xl">
                    {value}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8BA399]">{label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Main Groups Grid Section */}
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
        <PersonalCloudTreesSection />

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#F7F3E9] sm:text-3xl">
              Your Christmas Groups
            </h2>
            <p className="text-xs text-[#8BA399]">
              All the trees you&apos;re creating together.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* User Category Tabs */}
            <div className="flex flex-wrap items-center rounded-full border border-[#D6AD43]/25 bg-[#061812] p-1 text-xs">
              {[
                { id: 'all', label: `All (${stats.totalTrees})` },
                { id: 'created', label: `Created by Me (${stats.createdCount})` },
                { id: 'decorated', label: `Decorated by Me (${stats.decoratedCount})` },
                { id: 'joined', label: `Joined (${stats.joinedNotDecoratedCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoleFilter(tab.id)}
                  className={`rounded-full px-3 py-1 font-medium transition-colors ${
                    roleFilter === tab.id
                      ? 'bg-[#D6AD43] text-[#071C16]'
                      : 'text-[#8BA399] hover:text-[#F7F3E9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center rounded-full border border-[#D6AD43]/25 bg-[#061812] p-1 text-xs">
              {[
                { id: 'all', label: `All Trees (${stats.totalTrees})` },
                { id: 'private', label: `Private (${stats.privateCount})` },
                { id: 'public', label: `Public (${stats.publicCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-full px-3 py-1 font-medium transition-colors ${
                    filter === tab.id
                      ? 'bg-[#D6AD43] text-[#071C16]'
                      : 'text-[#8BA399] hover:text-[#F7F3E9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8BA399]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search your trees..."
                className="w-48 rounded-full border border-[#D6AD43]/25 bg-[#061812] py-1.5 pl-8 pr-3 text-base text-[#F7F3E9] placeholder-[#8BA399]/70 outline-none focus:border-[#D6AD43] sm:w-56 sm:text-xs"
              />
            </div>

            <label className="flex items-center gap-1.5 rounded-full border border-[#D6AD43]/25 bg-[#061812] px-3 py-1.5 text-xs text-[#F7F3E9]/85">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#D6AD43]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort shared trees"
                className="bg-transparent text-base outline-none sm:text-xs"
              >
                <option value="recent" className="bg-[#061812]">
                  Recently Updated
                </option>
                <option value="friends" className="bg-[#061812]">
                  Most Friends
                </option>
                <option value="name" className="bg-[#061812]">
                  Alphabetical
                </option>
              </select>
            </label>
          </div>
        </div>

        {/* Cards Grid with Actual Dynamic 3D Previews */}
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {filteredTrees.map((tree) => {
            const friendCount = tree.contributors?.length || 0;
            const decorCount = tree.decorations?.length || 0;

            return (
              <article
                key={tree.id}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/90 shadow-xl transition-all duration-300 hover:-translate-y-1 hover:border-[#D6AD43]/55"
              >
                {/* Shared Tree WebP Preview */}
                <div className="relative w-full">
                  <TreePreviewImage
                    previewKey={getSharedPreviewKey(tree)}
                    cloudTreeId={useCloudShared ? tree.id || tree.sharedTreeId : null}
                    expectedVersion={tree.previewVersion || 0}
                    isAuthorized={
                      tree.visibility === 'public' ||
                      tree.ownerId === currentUserId ||
                      (Array.isArray(tree.memberIds) &&
                        tree.memberIds.includes(currentUserId))
                    }
                    alt={`${tree.groupName || 'Shared'} Christmas tree preview`}
                    heightClassName="h-56"
                    fallbackMessage="Open tree to generate preview"
                  />

                  {/* Visibility badge (owner-only toggle) */}
                  <button
                    type="button"
                    disabled={tree.ownerId !== currentUserId}
                    onClick={() => {
                      if (useCloudShared) {
                        dispatch(
                          toggleCloudTreeVisibility({
                            id: tree.id,
                            actorId: currentUserId,
                            currentVisibility: tree.visibility,
                          })
                        );
                      } else {
                        dispatch(
                          toggleTreeVisibility({ id: tree.id, actorId: currentUserId })
                        );
                      }
                    }}
                    title={
                      tree.ownerId === currentUserId
                        ? 'Click to toggle Private / Public'
                        : 'Only the tree owner can change visibility'
                    }
                    className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/35 bg-[#061812]/85 px-2.5 py-0.5 text-[10px] font-medium text-[#F7F3E9] backdrop-blur-md hover:border-[#D6AD43] disabled:cursor-default disabled:opacity-85"
                  >
                    {tree.visibility === 'public' ? (
                      <>
                        <Globe className="h-2.5 w-2.5 text-[#D6AD43]" />
                        Public
                      </>
                    ) : (
                      <>
                        <Lock className="h-2.5 w-2.5 text-[#D6AD43]" />
                        Private
                      </>
                    )}
                  </button>

                  {/* Card Options Menu */}
                  <div className="absolute right-3 top-3 z-10">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuId(openMenuId === tree.id ? null : tree.id)
                      }
                      aria-label={`Options for ${tree.groupName}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#061812]/80 text-[#F7F3E9]/80 backdrop-blur-md hover:text-[#D6AD43]"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {openMenuId === tree.id && (
                      <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-[#D6AD43]/30 bg-[#061812] p-1 shadow-xl">
                        <button
                          type="button"
                          onClick={() => handleInviteFriends(tree)}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-[#D6AD43] hover:bg-white/5"
                        >
                          <Share2 className="h-3 w-3" />
                          Share / Invite Friends
                        </button>
                        {tree.ownerId === currentUserId && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setRenameTarget({ id: tree.id, name: tree.groupName });
                                setOpenMenuId(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#F7F3E9]/85 hover:bg-white/5"
                            >
                              Rename Tree
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setOpenMenuId(null);
                                if (useCloudShared) {
                                  try {
                                    await dispatch(
                                      createCloudSharedTree({
                                        ownerId: currentUserId,
                                        ownerName: currentUserName,
                                        ownerEmail: authUser?.email || null,
                                        groupName: `${tree.groupName} (Copy)`.slice(0, 60),
                                        themeId: tree.themeId || 'classic-red',
                                        themeLabel: tree.themeLabel || 'Classic Red & Gold',
                                        visibility: 'private',
                                        treeConfiguration: tree.treeConfiguration,
                                        lighting: tree.lighting,
                                      })
                                    ).unwrap();
                                    showToast(`Duplicated "${tree.groupName}"`);
                                  } catch (err) {
                                    showToast(
                                      typeof err === 'string'
                                        ? err
                                        : err?.message || 'Could not duplicate shared tree.'
                                    );
                                  }
                                } else {
                                  dispatch(
                                    duplicateSharedTree({
                                      id: tree.id,
                                      actorId: currentUserId,
                                      actorName: currentUserName,
                                    })
                                  );
                                  showToast(`Duplicated "${tree.groupName}"`);
                                }
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#F7F3E9]/85 hover:bg-white/5"
                            >
                              Duplicate Tree
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (useCloudShared) {
                                  dispatch(
                                    toggleCloudTreeVisibility({
                                      id: tree.id,
                                      actorId: currentUserId,
                                      currentVisibility: tree.visibility,
                                    })
                                  );
                                } else {
                                  dispatch(
                                    toggleTreeVisibility({
                                      id: tree.id,
                                      actorId: currentUserId,
                                    })
                                  );
                                }
                                setOpenMenuId(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#F7F3E9]/85 hover:bg-white/5"
                            >
                              {tree.visibility === 'public'
                                ? 'Make Private'
                                : 'Make Public'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteTarget({
                                  id: tree.id,
                                  groupName: tree.groupName,
                                });
                                setOpenMenuId(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete Tree
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between border-t border-[#F7F3E9]/8 p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
                        {tree.groupName}
                      </h3>
                      <span className="shrink-0 text-right text-[10px] text-[#8BA399]">
                        {tree.lastUpdated}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#D6AD43]/85">
                      {tree.themeLabel}
                    </p>
                    <p className="mt-1.5 text-[11px] text-[#8BA399]">
                      Owner:{' '}
                      <span className="text-[#F7F3E9]/85">{tree.ownerName}</span>
                    </p>
                  </div>

                  <div className="mt-4 border-t border-[#F7F3E9]/10 pt-3">
                    <div className="flex items-center justify-between text-[11px] text-[#F7F3E9]/85">
                      <span className="flex items-center gap-1">
                        <Users className="h-3 w-3 text-[#D6AD43]" />
                        {friendCount}{' '}
                        {friendCount === 1 ? 'Friend' : 'Friends'}
                      </span>
                      <span className="flex items-center gap-1 text-[#8BA399]">
                        <Gift className="h-3 w-3 text-[#D6AD43]/75" />
                        {decorCount}{' '}
                        {decorCount === 1 ? 'Decoration' : 'Decorations'}
                      </span>
                    </div>

                    <div className="mt-3">
                      <LeaderboardOptInToggle
                        tree={tree}
                        currentUserId={currentUserId}
                        useCloudShared={useCloudShared}
                        compact
                      />
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenTree(tree)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#D6AD43]/50 bg-[#D6AD43]/12 py-1.5 text-[11px] font-semibold text-[#D6AD43] transition-colors hover:bg-[#D6AD43] hover:text-[#071C16]"
                      >
                        <Play className="h-3 w-3" />
                        Open Tree
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInviteFriends(tree)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#F7F3E9]/15 bg-[#0B291F]/80 py-1.5 text-[11px] font-medium text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/40"
                      >
                        <UserPlus className="h-3 w-3 text-[#D6AD43]" />
                        Invite Friends
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom CTA Banner */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/85 px-6 py-5 sm:flex-row">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <Gift className="hidden h-6 w-6 text-[#D6AD43] sm:block" />
            <p className="font-editorial text-xl font-medium text-[#F7F3E9]">
              Your next Christmas memory starts here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-6 py-2.5 text-xs font-semibold text-[#071C16] shadow-lg transition-transform hover:scale-[1.03]"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Another Shared Tree
          </button>
        </div>
      </main>

      {/* Rename Tree Modal */}
      {renameTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!renameTarget.name.trim()) return;
              if (useCloudShared) {
                dispatch(
                  renameCloudSharedTree({
                    id: renameTarget.id,
                    groupName: renameTarget.name,
                    actorId: currentUserId,
                  })
                );
              } else {
                dispatch(
                  renameSharedTree({
                    id: renameTarget.id,
                    groupName: renameTarget.name,
                    actorId: currentUserId,
                  })
                );
              }
              showToast('Tree renamed');
              setRenameTarget(null);
            }}
            className="w-full max-w-sm rounded-3xl border border-[#D6AD43]/40 bg-[#061812] p-6 shadow-2xl"
          >
            <h3 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
              Rename Shared Tree
            </h3>
            <input
              type="text"
              required
              value={renameTarget.name}
              onChange={(e) =>
                setRenameTarget((prev) => ({ ...prev, name: e.target.value }))
              }
              className="mt-4 w-full rounded-xl border border-[#D6AD43]/25 bg-[#031214] px-3.5 py-2.5 text-base text-[#F7F3E9] outline-none focus:border-[#D6AD43] sm:text-xs"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="rounded-full border border-[#F7F3E9]/15 px-4 py-2 text-xs text-[#8BA399] hover:text-[#F7F3E9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#D6AD43] px-5 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-rose-400/35 bg-[#061812] p-6 shadow-2xl">
            <h3 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
              Delete &ldquo;{deleteTarget.groupName}&rdquo;?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#8BA399]">
              This will permanently remove this shared tree and its local decorations.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-[#F7F3E9]/15 px-4 py-2 text-xs text-[#8BA399] hover:text-[#F7F3E9]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = deleteTarget;
                  if (!target) return;
                  if (useCloudShared) {
                    try {
                      await dispatch(
                        deleteCloudSharedTree({
                          id: target.id,
                          actorId: currentUserId,
                        })
                      ).unwrap();
                      deleteShareTreePreview(getSharedPreviewKey(target)).catch(() => {});
                      showToast(`Deleted "${target.groupName}"`);
                      setDeleteTarget(null);
                    } catch (err) {
                      showToast(
                        typeof err === 'string'
                          ? err
                          : err?.message || 'Could not delete shared tree. Please retry.'
                      );
                    }
                  } else {
                    dispatch(
                      deleteSharedTree({
                        id: target.id,
                        actorId: currentUserId,
                      })
                    );
                    deleteShareTreePreview(getSharedPreviewKey(target)).catch(() => {});
                    showToast(`Deleted "${target.groupName}"`);
                    setDeleteTarget(null);
                  }
                }}
                className="rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Delete Tree
              </button>
            </div>
          </div>
        </div>
      )}

      <LandingFooter />

      {/* Create Shared Tree Modal */}
      {createModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCreateModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#D6AD43]/40 bg-[#061812] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F7F3E9]/10 pb-3">
              <h3 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
                New Shared Tree
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="text-[#8BA399] hover:text-[#F7F3E9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <label className="block">
                <span className="text-[#8BA399]">Group Name</span>
                <input
                  type="text"
                  required
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="e.g. Family Holiday 2026"
                  className="mt-1.5 w-full rounded-xl border border-[#D6AD43]/25 bg-[#031214] px-3.5 py-2.5 text-[#F7F3E9] outline-none focus:border-[#D6AD43]"
                />
              </label>

              <label className="block">
                <span className="text-[#8BA399]">Theme</span>
                <select
                  value={newThemeId}
                  onChange={(e) => setNewThemeId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D6AD43]/25 bg-[#031214] px-3.5 py-2.5 text-[#F7F3E9] outline-none"
                >
                  <option value="classic-red">Classic Red &amp; Gold</option>
                  <option value="winter-snow">Frosted Silver</option>
                  <option value="golden-glow">Elegant Gold</option>
                  <option value="candy-land">Candy Land</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[#8BA399]">Visibility</span>
                <select
                  value={newVisibility}
                  onChange={(e) => setNewVisibility(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#D6AD43]/25 bg-[#031214] px-3.5 py-2.5 text-[#F7F3E9] outline-none"
                >
                  <option value="private">Private (Invite Only)</option>
                  <option value="public">Public</option>
                </select>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-full border border-[#F7F3E9]/15 px-5 py-2 text-xs text-[#8BA399] hover:text-[#F7F3E9]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#D6AD43] px-6 py-2 text-xs font-semibold text-[#071C16] hover:brightness-105"
              >
                Create Tree
              </button>
            </div>
          </form>
        </div>
      )}

      <FestiveToast
        toast={
          toastMsg
            ? {
                message: toastMsg,
                variant: toastMsg.startsWith('Could not') ? 'error' : 'success',
              }
            : null
        }
        position="bottom-center"
        duration={0}
        compact
        onDismiss={() => setToastMsg('')}
      />

      <FestiveToast
        toast={festiveToast}
        onDismiss={() => setFestiveToast(null)}
      />

      <ShareTreePanel
        isOpen={Boolean(shareTargetTree)}
        sharedTree={shareTargetTree}
        onClose={() => setShareTargetId(null)}
      />
    </div>
  );
}
