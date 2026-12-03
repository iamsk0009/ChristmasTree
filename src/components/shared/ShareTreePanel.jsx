import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'react-redux';
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  Globe,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Plus,
  Sparkles,
  TreePine,
  Users,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  addPendingInvitation,
  addSharedTree,
  createCloudInvitation,
  createCloudSharedTree,
  revokeCloudInvitation,
  revokeInvitation,
  selectPendingInvitations,
  selectSavedTrees,
} from '../../features/savedTrees/savedTreesSlice';
import {
  selectCurrentUser,
  selectIsAuthenticated,
} from '../../features/auth/authSlice';
import { isFirebaseConfigured } from '../../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../../data/mockSharedTreesData';
import {
  loadShareTreePreview,
  subscribeToSharePreview,
} from '../../services/sharePreviewService';

export default function ShareTreePanel({
  isOpen,
  sharedTree,
  unlinkedPreviewConfig,
  onClose,
  onCreateSharedTree,
  onTreeCreated,
}) {
  const dispatch = useAppDispatch();
  const store = useStore();
  const savedTrees = useAppSelector(selectSavedTrees);
  const pendingInvitations = useAppSelector(selectPendingInvitations);
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const useCloudShared = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      authUser?.id &&
      !authUser?.isPreviewSession
  );
  const currentUserId =
    authUser?.id || (!isFirebaseConfigured ? SIMULATED_CURRENT_USER.id : null);

  const [treeNameInput, setTreeNameInput] = useState('');
  const [inviteEmailInput, setInviteEmailInput] = useState('');
  const [inviteStatusMsg, setInviteStatusMsg] = useState('');
  const [inviteErrorMsg, setInviteErrorMsg] = useState('');
  const [createErrorMsg, setCreateErrorMsg] = useState('');
  const [isSendingInvite, setIsSendingInvite] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const createLockRef = useRef(false);
  const [copyStatus, setCopyStatus] = useState('idle'); // 'idle' | 'copied' | 'error'
  const [showToast, setShowToast] = useState(false);
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [previewEntry, setPreviewEntry] = useState(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(true);
  const toastTimerRef = useRef(null);

  const previewKey =
    sharedTree?.id || sharedTree?.sharedTreeId || 'personal-workspace';

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setIsLoadingPreview(true);

    loadShareTreePreview(previewKey).then((entry) => {
      if (!active) return;
      setPreviewEntry(entry);
      setIsLoadingPreview(false);
    });

    const unsub = subscribeToSharePreview(previewKey, (entry) => {
      if (active) {
        setPreviewEntry(entry);
        setIsLoadingPreview(false);
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, [isOpen, previewKey]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Reset transient form state when switching trees or opening
  useEffect(() => {
    setCopyStatus('idle');
    setShowToast(false);
    setShowAllMembers(false);
    setIsCreating(false);
    setCreateErrorMsg('');
    setInviteErrorMsg('');
    setInviteStatusMsg('');
    createLockRef.current = false;
    if (!sharedTree) {
      setTreeNameInput('');
    }
  }, [sharedTree?.id, isOpen]);

  const treeInvites = useMemo(() => {
    if (!sharedTree) return [];
    return pendingInvitations.filter(
      (inv) =>
        (inv.sharedTreeId === sharedTree.sharedTreeId ||
          inv.treeId === sharedTree.id) &&
        inv.status === 'pending'
    );
  }, [pendingInvitations, sharedTree]);

  const members = useMemo(() => {
    if (!sharedTree) return [];
    const seen = new Set();
    const contributedIds = new Set(
      (sharedTree.decorations || []).map((d) => d.contributorId).filter(Boolean)
    );
    const list = [];

    const ownerId = sharedTree.ownerId || 'owner';
    seen.add(ownerId);
    list.push({
      id: ownerId,
      name: `${sharedTree.ownerName || 'You'} (Owner)`,
      contributed:
        contributedIds.has(ownerId) ||
        (sharedTree.decorations || []).some(
          (d) =>
            d.contributorName?.toLowerCase() ===
            (sharedTree.ownerName || '').split(' ')[0].toLowerCase()
        ),
    });

    for (const member of sharedTree.members || []) {
      if (!member?.id || seen.has(member.id)) continue;
      seen.add(member.id);
      list.push({
        id: member.id,
        name: member.name || 'Friend',
        contributed: contributedIds.has(member.id),
      });
    }

    for (const dec of sharedTree.decorations || []) {
      if (!dec.contributorId || seen.has(dec.contributorId)) continue;
      seen.add(dec.contributorId);
      list.push({
        id: dec.contributorId,
        name: dec.contributorName || 'Friend',
        contributed: true,
      });
    }
    return list;
  }, [sharedTree]);

  if (!isOpen) return null;

  const treeShareKey = sharedTree ? sharedTree.shareId || sharedTree.id : '';
  const invitationUrl = treeShareKey
    ? `${window.location.origin}/join/${treeShareKey}`
    : '';
  const openTreeUrl = treeShareKey
    ? `${window.location.origin}/tree/${treeShareKey}`
    : '';

  const triggerToast = () => {
    setShowToast(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setShowToast(false), 2600);
  };

  const handleCopyLink = async () => {
    if (!invitationUrl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(invitationUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = invitationUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        textarea.setSelectionRange(0, invitationUrl.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!ok) throw new Error('Copy failed');
      }
      setCopyStatus('copied');
      triggerToast();
      setTimeout(() => setCopyStatus('idle'), 2500);
    } catch {
      setCopyStatus('error');
      setTimeout(() => setCopyStatus('idle'), 3500);
    }
  };

  const handleCreateSharedTree = async (e) => {
    e?.preventDefault();
    if (createLockRef.current || isCreating || sharedTree) return;

    const existingLinked = savedTrees.find(
      (t) => t.linkedFromPersonal && t.ownerId === currentUserId
    );
    if (existingLinked) return;

    if (onCreateSharedTree) {
      onCreateSharedTree();
      return;
    }

    const trimmedName = treeNameInput.trim();
    if (!trimmedName) {
      setCreateErrorMsg('Please enter a group name.');
      return;
    }

    createLockRef.current = true;
    setIsCreating(true);
    setCreateErrorMsg('');
    const themeLabels = {
      'classic-red': 'Classic Red & Gold',
      'golden-glow': 'Golden Glow',
      'winter-snow': 'Winter Snow',
      'candy-land': 'Candy Land',
    };
    const resolvedThemeId = unlinkedPreviewConfig?.themeId || 'classic-red';

    try {
      let createdTree = null;
      if (useCloudShared) {
        createdTree = await dispatch(
          createCloudSharedTree({
            ownerId: currentUserId,
            ownerName: authUser?.name || SIMULATED_CURRENT_USER.name,
            ownerEmail: authUser?.email || null,
            groupName: trimmedName,
            themeId: resolvedThemeId,
            themeLabel: themeLabels[resolvedThemeId] || 'Classic Red & Gold',
            visibility: 'private',
            treeConfiguration: unlinkedPreviewConfig?.treeConfiguration,
            decorations: unlinkedPreviewConfig?.decorations || [],
            topper: unlinkedPreviewConfig?.topper || null,
            lighting: unlinkedPreviewConfig?.lighting,
            linkedFromPersonal: true,
          })
        ).unwrap();
      } else {
        dispatch(
          addSharedTree({
            groupName: trimmedName,
            themeId: resolvedThemeId,
            themeLabel: themeLabels[resolvedThemeId] || 'Classic Red & Gold',
            visibility: 'private',
            treeConfiguration: unlinkedPreviewConfig?.treeConfiguration,
            decorations: unlinkedPreviewConfig?.decorations || [],
            topper: unlinkedPreviewConfig?.topper || {
              type: 'none',
              color: '#FFD700',
              scale: 1,
            },
            lighting: unlinkedPreviewConfig?.lighting,
            linkedFromPersonal: true,
          })
        );
        const nextSavedTrees = store.getState().savedTrees;
        const activeId = nextSavedTrees?.activeSharedTreeId;
        createdTree =
          nextSavedTrees?.trees?.find((t) => t.id === activeId) || null;
      }
      onTreeCreated?.(createdTree);
    } catch (err) {
      setCreateErrorMsg(
        typeof err === 'string'
          ? err
          : err?.message || 'Could not create your shared tree. Please try again.'
      );
      createLockRef.current = false;
      setIsCreating(false);
    }
  };

  const isOwner = Boolean(sharedTree && currentUserId && sharedTree.ownerId === currentUserId);

  const handleSendEmailInvite = async (e) => {
    e.preventDefault();
    if (!sharedTree || !isOwner || isSendingInvite) return;
    setInviteErrorMsg('');
    setInviteStatusMsg('');
    const normalized = inviteEmailInput.trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setInviteErrorMsg('Please enter a valid email address.');
      return;
    }

    setIsSendingInvite(true);
    try {
      if (useCloudShared) {
        await dispatch(
          createCloudInvitation({
            treeId: sharedTree.id,
            sharedTreeId: sharedTree.sharedTreeId || sharedTree.id,
            shareId: sharedTree.shareId || sharedTree.id,
            treeName: sharedTree.groupName,
            inviterId: currentUserId,
            inviterName: authUser?.name || sharedTree.ownerName || 'Friend',
            inviterEmail: authUser?.email || null,
            inviteeEmail: normalized,
          })
        ).unwrap();
      } else {
        dispatch(
          addPendingInvitation({
            sharedTreeId: sharedTree.sharedTreeId || sharedTree.id,
            email: normalized,
          })
        );
      }
      setInviteEmailInput('');
      setInviteStatusMsg(`Invitation sent to ${normalized}`);
    } catch (err) {
      setInviteErrorMsg(typeof err === 'string' ? err : err?.message || 'Failed to send invitation.');
    } finally {
      setIsSendingInvite(false);
    }
  };

  const handleRevokeInvite = async (inviteId) => {
    if (!inviteId || !isOwner) return;
    if (useCloudShared) {
      await dispatch(revokeCloudInvitation({ id: inviteId, actorId: currentUserId }));
    } else {
      dispatch(revokeInvitation({ id: inviteId, actorId: currentUserId }));
    }
  };

  const whatsappUrl = invitationUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Let's decorate a Christmas tree together! Join my Christmas tree here: ${invitationUrl}`
      )}`
    : '';

  const emailHref = invitationUrl
    ? `mailto:?subject=${encodeURIComponent(
        `Join my Christmas tree: ${sharedTree?.groupName || 'My Christmas Tree'}`
      )}&body=${encodeURIComponent(
        `Let's decorate a Christmas tree together!\n\nOpen my shared Christmas tree here: ${invitationUrl}`
      )}`
    : '';

  const previewConfig = sharedTree
    ? {
        treeConfiguration: sharedTree.treeConfiguration,
        decorations: sharedTree.decorations,
        topper: sharedTree.topper,
        lighting: sharedTree.lighting,
      }
    : unlinkedPreviewConfig;

  const visibleMembers = showAllMembers ? members : members.slice(0, 4);
  const privacyLabel =
    sharedTree?.visibility === 'public'
      ? 'Public · Friends Group'
      : 'Private · Friends Only';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-panel-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      {/* Copy Success Toast */}
      {showToast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#D6AD43]/50 bg-[#07261F] px-4 py-2 text-xs font-medium text-[#FAF7F0] shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
        >
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span>Invitation link copied to clipboard!</span>
        </div>
      )}

      {!sharedTree ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="ct-scroll flex max-h-[92vh] w-full max-w-md flex-col overflow-y-auto rounded-t-3xl border border-[#D6AD43]/40 bg-[#041815] text-[#F7F3E9] shadow-[0_28px_80px_rgba(0,0,0,0.75)] sm:rounded-3xl"
        >
          <div className="flex items-start justify-between gap-4 border-b border-[#F7F3E9]/10 px-5 py-4 sm:px-6">
            <div>
              <h2
                id="share-panel-title"
                className="font-editorial text-2xl font-semibold text-[#F7F3E9]"
              >
                Create Your Christmas Group
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#8BA399]">
                Give your group a name and invite friends to decorate together.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isCreating}
              aria-label="Close group creation modal"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#061812] text-[#8BA399] hover:border-[#D6AD43]/50 hover:text-[#F7F3E9] disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleCreateSharedTree} noValidate className="p-5 sm:p-6">
            <div>
              <label
                htmlFor="shared-tree-name-input"
                className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]"
              >
                Group Name
              </label>
              <input
                id="shared-tree-name-input"
                type="text"
                required
                maxLength={60}
                autoFocus
                value={treeNameInput}
                onChange={(e) => {
                  setTreeNameInput(e.target.value);
                  if (createErrorMsg) setCreateErrorMsg('');
                }}
                placeholder="Our Family Christmas 2026"
                className="w-full rounded-xl border border-[#D6AD43]/30 bg-[#031214] px-3.5 py-2.5 text-xs text-[#F7F3E9] placeholder-[#8BA399]/60 outline-none focus:border-[#D6AD43]"
              />
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#F7F3E9]/10 bg-[#031214]/70 px-3 py-2 text-[11px] text-[#8BA399]">
              <Lock className="h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
              <span>Private · Friends Only by default</span>
            </div>

            {createErrorMsg && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200"
              >
                {createErrorMsg}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isCreating}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#F7F3E9]/15 bg-[#061812] px-4 py-2 text-xs font-medium text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/40 hover:text-[#F7F3E9] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-5 py-2 text-xs font-semibold text-[#071C16] shadow-lg transition-all hover:brightness-105 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {isCreating ? 'Creating...' : 'Create Group & Share'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          className="ct-scroll flex max-h-[92vh] w-full max-w-3xl flex-col overflow-y-auto rounded-t-3xl border border-[#D6AD43]/40 bg-[#041815] text-[#F7F3E9] shadow-[0_28px_80px_rgba(0,0,0,0.75)] sm:rounded-3xl"
        >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#F7F3E9]/10 px-5 py-4 sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="share-panel-title"
                className="font-editorial text-2xl font-semibold text-[#F7F3E9] sm:text-3xl"
              >
                Share Your Christmas Tree
              </h2>
              {sharedTree && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/40 bg-[#0B291F] px-2.5 py-0.5 text-[10px] font-medium text-[#D6AD43]">
                  {sharedTree.visibility === 'public' ? (
                    <Globe className="h-3 w-3" />
                  ) : (
                    <Lock className="h-3 w-3" />
                  )}
                  {privacyLabel}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#8BA399]">
              Invite your friends to decorate and leave Christmas wishes together.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share panel"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F7F3E9]/15 bg-[#061812] text-[#8BA399] hover:border-[#D6AD43]/50 hover:text-[#F7F3E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-5 p-5 sm:p-6 md:grid-cols-12">
          {/* Left: Generated WebP Preview & Tree Metadata */}
          <div className="flex flex-col gap-3 md:col-span-5">
            <div className="relative flex h-64 w-full items-center justify-center overflow-hidden rounded-2xl border border-[#D6AD43]/25 bg-[radial-gradient(circle_at_50%_45%,rgba(23,107,56,0.22),#04120E_78%)] p-1 sm:h-72">
              {isLoadingPreview ? (
                <div
                  aria-hidden="true"
                  className="h-44 w-36 animate-pulse rounded-2xl border border-[#FAF7F0]/10 bg-[#0A251D]/55"
                />
              ) : previewEntry?.url ? (
                <img
                  src={previewEntry.url}
                  alt={`${sharedTree?.groupName || 'Personal'} Christmas tree preview`}
                  width={previewEntry.width || 480}
                  height={previewEntry.height || 560}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D6AD43]/35 bg-[#0B2D23]">
                    <TreePine className="h-7 w-7 text-[#D6AD43]" />
                  </div>
                  <p className="max-w-[180px] text-[11px] text-[#9EB5AC]">
                    Save your tree changes to generate a preview image.
                  </p>
                </div>
              )}
            </div>

            {sharedTree ? (
              <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#061812]/80 p-3.5 text-xs">
                <dl className="grid grid-cols-2 gap-y-1.5 text-[11px]">
                  <dt className="text-[#8BA399]">Tree Name</dt>
                  <dd className="truncate text-right font-semibold text-[#F7F3E9]">
                    {sharedTree.groupName}
                  </dd>
                  <dt className="text-[#8BA399]">Owner</dt>
                  <dd className="text-right text-[#F7F3E9]/90">
                    {sharedTree.ownerName || 'You'}
                  </dd>
                  <dt className="text-[#8BA399]">Privacy</dt>
                  <dd className="text-right text-[#D6AD43]">
                    {privacyLabel}
                  </dd>
                  <dt className="text-[#8BA399]">Decorations</dt>
                  <dd className="text-right font-mono text-[#F7F3E9]">
                    {sharedTree.decorations?.length || 0}
                  </dd>
                </dl>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/90 p-3.5 text-center">
                <p className="text-xs font-medium text-[#F7F3E9]">
                  Personal Workspace Tree
                </p>
                <p className="mt-1 text-[11px] text-[#8BA399]">
                  Your current tree style, ornaments, lights, and topper will be preserved.
                </p>
              </div>
            )}
          </div>

          {/* Right: Sharing Actions or Create Shared Tree */}
          <div className="flex flex-col gap-4 md:col-span-7">
            {sharedTree ? (
              <>
                {/* Invitation URL & Copy Link */}
                <div className="rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/85 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F7F3E9]">
                      <Link2 className="h-3.5 w-3.5 text-[#D6AD43]" />
                      Invitation Link
                    </span>
                    <a
                      href={openTreeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#D6AD43] hover:underline"
                    >
                      Open Tree
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-1 text-[11px] text-[#8BA399]">
                    Anyone with this private link can view your tree and join to leave a wish.
                  </p>

                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={invitationUrl}
                      aria-label="Share invitation URL"
                      onFocus={(e) => e.target.select()}
                      className="min-w-0 flex-1 rounded-xl border border-[#D6AD43]/25 bg-[#031214] px-3 py-2.5 font-mono text-[11px] text-[#F7F3E9]/90 outline-none focus:border-[#D6AD43]"
                    />
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-4 py-2.5 text-xs font-semibold text-[#071C16] shadow-md transition-all hover:brightness-105"
                    >
                      {copyStatus === 'copied' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Link
                        </>
                      )}
                    </button>
                  </div>

                  {copyStatus === 'error' && (
                    <p className="mt-2 text-[11px] text-rose-400">
                      Unable to access clipboard automatically. Please select and copy the link above.
                    </p>
                  )}

                  {/* Social & Email Share Buttons */}
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-600/20 px-4 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-600/30"
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-300" />
                      Share on WhatsApp
                    </a>

                    <a
                      href={emailHref}
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#D6AD43]/35 bg-[#0B291F] px-4 py-2 text-xs font-semibold text-[#F7F3E9] transition-colors hover:border-[#D6AD43]/60 hover:bg-[#D6AD43]/15"
                    >
                      <Mail className="h-4 w-4 text-[#D6AD43]" />
                      Email Share Link
                    </a>
                  </div>

                  {isOwner && (
                    <div className="mt-4 border-t border-[#F7F3E9]/10 pt-3.5">
                      <form onSubmit={handleSendEmailInvite} className="flex items-center gap-2">
                        <input
                          type="email"
                          value={inviteEmailInput}
                          onChange={(e) => setInviteEmailInput(e.target.value)}
                          placeholder="friend@example.com"
                          aria-label="Invite friend by email"
                          className="min-w-0 flex-1 rounded-xl border border-[#D6AD43]/25 bg-[#031214] px-3 py-2 text-xs text-[#F7F3E9] placeholder-[#8BA399]/60 outline-none focus:border-[#D6AD43]"
                        />
                        <button
                          type="submit"
                          disabled={isSendingInvite}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#D6AD43]/40 bg-[#D6AD43]/15 px-3.5 py-2 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#D6AD43]/25 disabled:opacity-60"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          {isSendingInvite ? 'Sending...' : 'Send Invite'}
                        </button>
                      </form>
                      {inviteStatusMsg && (
                        <p className="mt-1.5 text-[11px] text-emerald-300">{inviteStatusMsg}</p>
                      )}
                      {inviteErrorMsg && (
                        <p className="mt-1.5 text-[11px] text-rose-400">{inviteErrorMsg}</p>
                      )}
                      {treeInvites.length > 0 && (
                        <div className="mt-2.5 space-y-1">
                          {treeInvites.map((inv) => (
                            <div
                              key={inv.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#F7F3E9]/10 bg-[#031214]/75 px-2.5 py-1 text-[11px]"
                            >
                              <span className="truncate text-[#F7F3E9]/85">
                                {inv.inviteeEmail || inv.email}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRevokeInvite(inv.id)}
                                className="shrink-0 text-[10px] font-medium text-rose-400 hover:text-rose-300"
                              >
                                Revoke
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Group Members */}
                <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#061812]/80 p-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F7F3E9]">
                      <Users className="h-3.5 w-3.5 text-[#D6AD43]" />
                      Group Members ({members.length})
                    </span>
                    {members.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setShowAllMembers((v) => !v)}
                        className="text-[11px] font-medium text-[#D6AD43] hover:underline"
                      >
                        {showAllMembers ? 'Show Less' : 'View All'}
                      </button>
                    )}
                  </div>

                  <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {visibleMembers.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-lg bg-[#031214]/80 px-3 py-1.5 text-[11px]"
                      >
                        <span className="font-medium text-[#F7F3E9]/90">
                          {m.name}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 ${
                            m.contributed ? 'text-[#D6AD43]' : 'text-[#8BA399]'
                          }`}
                        >
                          {m.contributed ? (
                            <>
                              <Gift className="h-3 w-3" />
                              Decoration added
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3 w-3" />
                              Owner
                            </>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <form
                onSubmit={handleCreateSharedTree}
                className="flex flex-1 flex-col justify-center rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/85 p-6"
              >
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D6AD43]/35 bg-[#D6AD43]/12">
                  <Users className="h-5 w-5 text-[#D6AD43]" />
                </div>
                <h3 className="text-center font-editorial text-2xl font-semibold text-[#F7F3E9]">
                  Create a Shared Tree to Invite Friends
                </h3>
                <p className="mx-auto mt-2 max-w-sm text-center text-xs leading-relaxed text-[#8BA399]">
                  Generate a private invitation link for your current tree so friends
                  can admire it, hang ornaments, and leave sealed Christmas wishes.
                </p>

                <div className="mt-5">
                  <label
                    htmlFor="shared-tree-name-input"
                    className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#D6AD43]"
                  >
                    Shared Tree Name
                  </label>
                  <input
                    id="shared-tree-name-input"
                    type="text"
                    maxLength={48}
                    value={treeNameInput}
                    onChange={(e) => setTreeNameInput(e.target.value)}
                    placeholder="My Christmas Tree"
                    className="w-full rounded-xl border border-[#D6AD43]/30 bg-[#031214] px-3.5 py-2.5 text-xs text-[#F7F3E9] placeholder-[#8BA399]/60 outline-none focus:border-[#D6AD43]"
                  />
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#F7F3E9]/10 bg-[#031214]/70 px-3 py-2 text-[11px] text-[#8BA399]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#D6AD43]" />
                  <span>Private · Friends Only by default</span>
                </div>

                {createErrorMsg && (
                  <p className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                    {createErrorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isCreating}
                  className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C35C] via-[#D6AD43] to-[#C2982E] px-6 py-2.5 text-xs font-semibold text-[#071C16] shadow-lg transition-all hover:brightness-105 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  Create a Shared Tree
                </button>
              </form>
            )}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
