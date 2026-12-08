import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CloudUpload,
  Loader2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  TreePine,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectCurrentUser } from '../../features/auth/authSlice';
import {
  deleteCloudPersonalTree,
  fetchUserPersonalTrees,
  migrateLocalPersonalTreeToCloud,
  renameCloudPersonalTree,
  selectMigratedUids,
  selectMigrationStatus,
  selectPersonalTrees,
  selectPersonalTreesError,
  selectPersonalTreesLoading,
} from '../../features/personalTrees/personalTreesSlice';
import { isFirebaseConfigured } from '../../services/firebase/firebase';
import {
  deleteShareTreePreview,
  getPersonalPreviewKey,
} from '../../services/sharePreviewService';
import TreePreviewImage from '../shared/TreePreviewImage';

function readLocalBackupSnapshot() {
  try {
    const rawTree = localStorage.getItem('christmastree_tree_v1');
    if (!rawTree) return null;
    const localTree = JSON.parse(rawTree);
    const rawOrnaments = localStorage.getItem('christmastree_ornaments_v1');
    const localOrnaments = rawOrnaments ? JSON.parse(rawOrnaments) : { items: [], lights: {} };
    const rawTopper = localStorage.getItem('christmastree_topper_v1');
    const localTopper = rawTopper ? JSON.parse(rawTopper) : {};
    const rawEnv = localStorage.getItem('christmastree_env_v1');
    const localEnv = rawEnv ? JSON.parse(rawEnv) : { preset: 'classic-red' };
    return { localTree, localOrnaments, localTopper, localEnv };
  } catch {
    return null;
  }
}

export default function PersonalCloudTreesSection() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const authUser = useAppSelector(selectCurrentUser);
  const personalTrees = useAppSelector(selectPersonalTrees);
  const loading = useAppSelector(selectPersonalTreesLoading);
  const error = useAppSelector(selectPersonalTreesError);
  const migrationStatus = useAppSelector(selectMigrationStatus);
  const migratedUids = useAppSelector(selectMigratedUids);

  const [renameTarget, setRenameTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const canUseCloud = Boolean(
    isFirebaseConfigured &&
      authUser?.id &&
      authUser?.emailVerified &&
      !authUser?.isPreviewSession
  );

  useEffect(() => {
    if (!canUseCloud) return;
    dispatch(fetchUserPersonalTrees(authUser.id));
  }, [canUseCloud, authUser?.id, dispatch]);

  const localBackup = useMemo(() => readLocalBackupSnapshot(), []);
  const showMigrationOffer = Boolean(
    canUseCloud &&
      localBackup &&
      !migratedUids.includes(authUser.id) &&
      migrationStatus !== 'migrated'
  );

  if (!canUseCloud) return null;

  const handleMigrateLocal = () => {
    if (!localBackup || migrationStatus === 'migrating') return;
    dispatch(
      migrateLocalPersonalTreeToCloud({
        uid: authUser.id,
        ownerName: authUser.name,
        ...localBackup,
      })
    );
  };

  return (
    <section className="mb-12 border-b border-[#D6AD43]/15 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-[#F7F3E9] sm:text-3xl">
            My Personal Cloud Trees
          </h2>
          <p className="text-xs text-[#8BA399]">
            Private trees synced to your account across devices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch(fetchUserPersonalTrees(authUser.id))}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D6AD43]/30 bg-[#061812] px-3.5 py-1.5 text-xs text-[#F5D78E] hover:border-[#D6AD43]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate('/select-tree')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D6AD43] px-4 py-1.5 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Personal Tree
          </button>
        </div>
      </div>

      {/* Controlled Local-to-Cloud Backup Banner (never auto-runs) */}
      {showMigrationOffer && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D6AD43]/35 bg-[#071C16]/90 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 text-[#E2ECE8]">
            <CloudUpload className="h-4 w-4 shrink-0 text-[#D6AD43]" />
            <span>
              We found a local personal tree in this browser. Back it up to your cloud
              account without removing your local copy?
            </span>
          </div>
          <button
            type="button"
            disabled={migrationStatus === 'migrating'}
            onClick={handleMigrateLocal}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#D6AD43] px-4 py-1.5 text-[11px] font-semibold text-[#061812] hover:bg-[#E7C66E] disabled:opacity-60"
          >
            {migrationStatus === 'migrating' && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            <span>
              {migrationStatus === 'migrating' ? 'Backing Up...' : 'Back Up Local Tree'}
            </span>
          </button>
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-rose-400/35 bg-rose-950/50 px-4 py-3 text-xs text-rose-200">
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => dispatch(fetchUserPersonalTrees(authUser.id))}
            className="rounded-full border border-rose-300/40 px-3 py-1 text-[11px] font-semibold hover:bg-rose-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {loading && personalTrees.length === 0 ? (
        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl border border-[#D6AD43]/20 bg-[#061812]/70 py-10 text-xs text-[#8BA399]">
          <Loader2 className="h-4 w-4 animate-spin text-[#D6AD43]" />
          Loading your cloud trees...
        </div>
      ) : personalTrees.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#D6AD43]/20 bg-[#061812]/70 p-8 text-center">
          <TreePine className="mx-auto mb-2 h-6 w-6 text-[#D6AD43]" />
          <p className="text-sm font-medium text-[#F7F3E9]">No cloud personal trees yet</p>
          <p className="mt-1 text-xs text-[#8BA399]">
            Create a personal tree to access and decorate it across devices.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {personalTrees.map((tree) => (
            <article
              key={tree.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#D6AD43]/25 bg-[#061812]/90 shadow-lg"
            >
              <TreePreviewImage
                previewKey={getPersonalPreviewKey(tree.id)}
                cloudTreeId={tree.id}
                expectedVersion={tree.previewVersion || 0}
                isAuthorized={Boolean(
                  authUser?.id && (!tree.ownerId || tree.ownerId === authUser.id)
                )}
                alt={`${tree.treeName || tree.groupName || 'Personal'} tree preview`}
                heightClassName="h-44"
                fallbackMessage="Open tree to generate preview"
              />
              <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
                    {tree.treeName || tree.groupName || 'My Christmas Tree'}
                  </h3>
                  <span className="rounded-full border border-[#D6AD43]/30 bg-[#D6AD43]/10 px-2 py-0.5 text-[10px] text-[#F5D78E]">
                    Private
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#8BA399]">
                  Theme: {tree.themeId || 'classic-red'}
                  {typeof tree.ornamentCount === 'number'
                    ? ` · ${tree.ornamentCount} decorations`
                    : ''}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    navigate(`/create?treeId=${encodeURIComponent(tree.id)}`)
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#D6AD43] px-3 py-2 text-xs font-semibold text-[#061812] hover:bg-[#E7C66E]"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Open
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRenameTarget({
                      id: tree.id,
                      name: tree.treeName || tree.groupName || 'My Christmas Tree',
                    })
                  }
                  aria-label="Rename personal tree"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/15 text-[#8BA399] hover:border-[#D6AD43]/45 hover:text-[#D6AD43]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      id: tree.id,
                      name: tree.treeName || tree.groupName || 'My Christmas Tree',
                    })
                  }
                  aria-label="Delete personal tree"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F7F3E9]/15 text-[#8BA399] hover:border-rose-400/50 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {renameTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!renameTarget.name.trim()) return;
              await dispatch(
                renameCloudPersonalTree({
                  treeId: renameTarget.id,
                  treeName: renameTarget.name,
                })
              );
              setRenameTarget(null);
            }}
            className="w-full max-w-sm rounded-3xl border border-[#D6AD43]/40 bg-[#061812] p-6 shadow-2xl"
          >
            <h3 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
              Rename Personal Tree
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
                className="rounded-full border border-[#F7F3E9]/15 px-4 py-2 text-xs text-[#8BA399]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#D6AD43] px-5 py-2 text-xs font-semibold text-[#061812]"
              >
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-3xl border border-rose-400/35 bg-[#061812] p-6 shadow-2xl">
            <h3 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
              Delete &ldquo;{deleteTarget.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs text-[#8BA399]">
              This permanently removes this personal tree and its cloud ornaments.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-[#F7F3E9]/15 px-4 py-2 text-xs text-[#8BA399]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const targetId = deleteTarget.id;
                  await dispatch(deleteCloudPersonalTree(targetId));
                  deleteShareTreePreview(getPersonalPreviewKey(targetId)).catch(() => {});
                  setDeleteTarget(null);
                }}
                className="rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
