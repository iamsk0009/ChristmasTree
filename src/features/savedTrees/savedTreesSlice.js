import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import {
  DEFAULT_SHARED_INVITATIONS,
  DEFAULT_SHARED_TREES,
  SIMULATED_CURRENT_USER,
} from '../../data/mockSharedTreesData';
import {
  countDecorationType,
  getDecorationCatalogId,
  MAX_ORNAMENTS_PER_TYPE,
  validateSharedContribution,
} from '../../utils/contributionRules';
import {
  createSharedTree,
  deleteSharedTreeDocument,
  leaveSharedTree,
  removeTreeMember,
  updateSharedTreeMetadata,
} from '../../services/firebase/treeService';
import {
  acceptInvitation as acceptCloudInviteService,
  createInvitation as createCloudInviteService,
  declineInvitation as declineCloudInviteService,
  joinSharedTreeByShareLink,
  revokeInvitation as revokeCloudInviteService,
} from '../../services/firebase/invitationService';
import {
  addSharedTreeContribution,
  finishSharedTreeContribution,
  removeSharedTreeContribution,
  updateSharedTreeContribution,
} from '../../services/firebase/ornamentService';
import { createCoalescedUpdateQueue } from '../../utils/coalescedUpdateQueue';

const sharedPositionUpdateQueue = createCoalescedUpdateQueue(100);

export const createCloudSharedTree = createAsyncThunk(
  'savedTrees/createCloudSharedTree',
  async (payload, { rejectWithValue }) => {
    try {
      return await createSharedTree(payload);
    } catch (err) {
      return rejectWithValue(err.message || 'Could not create shared tree.');
    }
  }
);

export const toggleCloudTreeVisibility = createAsyncThunk(
  'savedTrees/toggleCloudTreeVisibility',
  async ({ id, actorId, currentVisibility }, { rejectWithValue }) => {
    try {
      const nextVis = currentVisibility === 'public' ? 'private' : 'public';
      await updateSharedTreeMetadata(id, actorId, { visibility: nextVis });
      return { id, visibility: nextVis };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not update tree visibility.');
    }
  }
);

export const toggleCloudLeaderboardOptIn = createAsyncThunk(
  'savedTrees/toggleCloudLeaderboardOptIn',
  async ({ id, actorId, nextOptIn }, { rejectWithValue }) => {
    try {
      await updateSharedTreeMetadata(id, actorId, { leaderboardOptIn: Boolean(nextOptIn) });
      return { id, leaderboardOptIn: Boolean(nextOptIn) };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not update leaderboard participation.');
    }
  }
);

export const renameCloudSharedTree = createAsyncThunk(
  'savedTrees/renameCloudSharedTree',
  async ({ id, groupName, actorId }, { rejectWithValue }) => {
    try {
      const trimmed = String(groupName || '').trim().slice(0, 60);
      await updateSharedTreeMetadata(id, actorId, { groupName: trimmed });
      return { id, groupName: trimmed };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not rename shared tree.');
    }
  }
);

export const deleteCloudSharedTree = createAsyncThunk(
  'savedTrees/deleteCloudSharedTree',
  async ({ id, actorId }, { rejectWithValue }) => {
    try {
      await deleteSharedTreeDocument(id, actorId);
      return { id };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not delete shared tree.');
    }
  }
);

export const createCloudInvitation = createAsyncThunk(
  'savedTrees/createCloudInvitation',
  async (payload, { rejectWithValue }) => {
    try {
      return await createCloudInviteService(payload);
    } catch (err) {
      return rejectWithValue(err.message || 'Could not send invitation.');
    }
  }
);

export const revokeCloudInvitation = createAsyncThunk(
  'savedTrees/revokeCloudInvitation',
  async ({ id, actorId }, { rejectWithValue }) => {
    try {
      await revokeCloudInviteService(id, actorId);
      return { id };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not revoke invitation.');
    }
  }
);

export const acceptCloudInvitation = createAsyncThunk(
  'savedTrees/acceptCloudInvitation',
  async ({ invitationId, treeId, shareId = null, token = null, user }, { rejectWithValue }) => {
    try {
      if (invitationId || token) {
        return await acceptCloudInviteService({ invitationId, treeId, shareId, token, user });
      }
      return await joinSharedTreeByShareLink({ treeId, shareId, user });
    } catch (err) {
      return rejectWithValue(err.message || 'Could not join shared tree.');
    }
  }
);

export const declineCloudInvitation = createAsyncThunk(
  'savedTrees/declineCloudInvitation',
  async ({ invitationId, user }, { rejectWithValue }) => {
    try {
      await declineCloudInviteService(invitationId, user);
      return { id: invitationId };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not decline invitation.');
    }
  }
);

export const removeCloudTreeMember = createAsyncThunk(
  'savedTrees/removeCloudTreeMember',
  async ({ treeId, memberUid, actorUid }, { rejectWithValue }) => {
    try {
      await removeTreeMember(treeId, memberUid, actorUid);
      return { treeId, memberUid };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not remove member.');
    }
  }
);

export const leaveCloudSharedTree = createAsyncThunk(
  'savedTrees/leaveCloudSharedTree',
  async ({ treeId, memberUid }, { rejectWithValue }) => {
    try {
      await leaveSharedTree(treeId, memberUid);
      return { treeId, memberUid };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not leave shared tree.');
    }
  }
);

export const submitCloudSharedContribution = createAsyncThunk(
  'savedTrees/submitCloudSharedContribution',
  async ({ treeId, decoration }, { rejectWithValue }) => {
    try {
      const res = await addSharedTreeContribution({ treeId, decoration });
      return {
        treeId,
        contributionId: res.contributionId,
        ornamentId: res.ornamentId,
        decoration: res.decoration,
      };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not save your contribution.');
    }
  }
);

export const updateCloudSharedContribution = createAsyncThunk(
  'savedTrees/updateCloudSharedContribution',
  async ({ treeId, decorationId, contributorId, updates }, { rejectWithValue }) => {
    try {
      const payload = { treeId, decorationId, contributorId, updates };
      const positionOnly =
        Array.isArray(updates?.position) &&
        Object.keys(updates).every((key) => key === 'position' || key === 'rotation');
      if (positionOnly) {
        const key = JSON.stringify([treeId, decorationId]);
        return await sharedPositionUpdateQueue.enqueue(
          key,
          payload,
          ({ treeId: id, decorationId: itemId, updates: queuedUpdates }) =>
            updateSharedTreeContribution({
              treeId: id,
              decorationId: itemId,
              updates: queuedUpdates,
            })
        );
      }
      await updateSharedTreeContribution({ treeId, decorationId, updates });
      return payload;
    } catch (err) {
      return rejectWithValue(err.message || 'Could not update your decoration.');
    }
  }
);

export const removeCloudSharedContribution = createAsyncThunk(
  'savedTrees/removeCloudSharedContribution',
  async ({ treeId, decorationId, contributorId }, { rejectWithValue }) => {
    try {
      await removeSharedTreeContribution({ treeId, decorationId });
      return { treeId, decorationId, contributorId };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not remove your contribution.');
    }
  }
);

export const finishCloudSharedContribution = createAsyncThunk(
  'savedTrees/finishCloudSharedContribution',
  async ({ treeId, contributorId }, { rejectWithValue }) => {
    try {
      const res = await finishSharedTreeContribution({ treeId });
      return {
        treeId,
        contributorId: contributorId || res.contributionId,
        status: res.status || 'completed',
        completedAt: res.completedAt || new Date().toISOString(),
      };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not finalize your decoration.');
    }
  }
);

export const updateCloudSharedTreeConfig = createAsyncThunk(
  'savedTrees/updateCloudSharedTreeConfig',
  async (
    { sharedTreeId, actorId, treeConfiguration, topper, lighting, themeId, themeLabel },
    { rejectWithValue }
  ) => {
    try {
      await updateSharedTreeMetadata(sharedTreeId, actorId, {
        treeConfiguration,
        topper,
        lighting,
        themeId,
        themeLabel,
      });
      return {
        sharedTreeId,
        treeConfiguration,
        topper,
        lighting,
        themeId,
        themeLabel,
      };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not save shared tree settings.');
    }
  }
);

const STORAGE_KEY = 'christmastree_shared_trees_v3';
const LEGACY_STORAGE_KEY = 'christmastree_shared_trees_v2';
const INVITES_STORAGE_KEY = 'christmastree_pending_invites_v1';

function migrateTreeEntry(t) {
  const decorations = Array.isArray(t.decorations) ? t.decorations : [];
  const contributors = Array.isArray(t.contributors)
    ? t.contributors
    : decorations.map((d) => d.contributorId);
  const usedContributionUserIds = Array.isArray(t.usedContributionUserIds)
    ? t.usedContributionUserIds
    : [...contributors];

  let members = Array.isArray(t.members) ? [...t.members] : null;
  if (!members) {
    const ownerId = t.ownerId || 'user-local';
    const ownerName = t.ownerName || 'You';
    members = [{ id: ownerId, name: ownerName, role: 'owner', joinedAt: t.updatedAt || '2026-11-01T10:00:00Z' }];
    const seen = new Set([ownerId]);
    decorations.forEach((d) => {
      if (d.contributorId && !seen.has(d.contributorId)) {
        seen.add(d.contributorId);
        members.push({
          id: d.contributorId,
          name: d.contributorName || 'Friend',
          role: 'member',
          joinedAt: d.createdAt || '2026-11-10T12:00:00Z',
        });
      }
    });
  }

  return {
    ...t,
    shareId: t.shareId || `${t.id}-share`,
    contributors,
    usedContributionUserIds,
    members,
    decorations,
    wishDecorations: Array.isArray(t.wishDecorations) ? t.wishDecorations : [],
  };
}

function loadSavedTrees() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const valid = parsed.every(
      (t) => Array.isArray(t.decorations) && Array.isArray(t.contributors)
    );
    if (!valid) return null;
    const migrated = parsed.map(migrateTreeEntry);
    const hasEvergreen = migrated.some((t) => t.id === 'shared-evergreen-circle');
    if (!hasEvergreen) {
      const seed = DEFAULT_SHARED_TREES.find((t) => t.id === 'shared-evergreen-circle');
      if (seed) migrated.push(seed);
    }
    return migrated;
  } catch {
    return null;
  }
}

function persistSavedTrees(trees) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trees));
  } catch {
    // Ignore storage errors
  }
}

function loadPendingInvitations() {
  try {
    const raw = localStorage.getItem(INVITES_STORAGE_KEY);
    if (!raw) return DEFAULT_SHARED_INVITATIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_SHARED_INVITATIONS;
  } catch {
    return DEFAULT_SHARED_INVITATIONS;
  }
}

function persistPendingInvitations(invites) {
  try {
    localStorage.setItem(INVITES_STORAGE_KEY, JSON.stringify(invites));
  } catch {
    // Ignore storage errors
  }
}

const initialState = {
  trees: loadSavedTrees() || DEFAULT_SHARED_TREES,
  activeSharedTreeId: null,
  pendingInvitations: loadPendingInvitations(),
  cloudSyncActive: false,
  cloudLoading: false,
  cloudError: null,
  lastRuleMessage: null,
  optimisticAdditions: {},
  optimisticRemovals: {},
  pendingPositionUpdates: {},
};

const savedTreesSlice = createSlice({
  name: 'savedTrees',
  initialState,
  reducers: {
    setActiveSharedTree(state, action) {
      state.activeSharedTreeId = action.payload;
    },
    clearActiveSharedTree(state) {
      state.activeSharedTreeId = null;
    },
    toggleTreeVisibility(state, action) {
      const payload = action.payload;
      const id = typeof payload === 'string' ? payload : payload?.id;
      const actorId = typeof payload === 'object' ? payload?.actorId : null;
      const tree = state.trees.find((t) => t.id === id);
      if (!tree) return;
      if (!actorId || tree.ownerId !== actorId) {
        state.lastRuleMessage = 'Only the tree owner can change tree visibility.';
        return;
      }
      const nextVis = tree.visibility === 'public' ? 'private' : 'public';
      tree.visibility = nextVis;
      tree.published = nextVis === 'public';
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    addSharedTree(state, action) {
      const {
        groupName,
        themeId,
        themeLabel,
        visibility,
        treeConfiguration,
        decorations,
        topper,
        lighting,
        linkedFromPersonal = false,
        sourcePersonalTreeId = null,
      } = action.payload;
      if (!groupName || !groupName.trim()) return;

      if (linkedFromPersonal) {
        const existingLinked = state.trees.find(
          (t) =>
            t.ownerId === SIMULATED_CURRENT_USER.id &&
            (sourcePersonalTreeId
              ? t.sourcePersonalTreeId === sourcePersonalTreeId ||
                (t.linkedFromPersonal && !t.sourcePersonalTreeId)
              : t.linkedFromPersonal && !t.sourcePersonalTreeId)
        );
        if (existingLinked) {
          state.activeSharedTreeId = existingLinked.id;
          persistSavedTrees(state.trees);
          return;
        }
      }

      const ts = Date.now();
      const id = `shared-${ts}`;
      const slug = groupName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24);
      const shareId = `${slug || 'tree'}-${ts.toString(36)}`;

      const themeDefaults = {
        'winter-snow': {
          foliageColor: '#1C4D3E',
          colorModified: true,
          frostAmount: 0.82,
          topper: { type: 'silver-star', color: '#E2E8F0', scale: 1.05 },
          lighting: {
            enabled: true,
            style: 'cool-white',
            colors: ['#E0F2FE', '#BAE6FD'],
            color: '#BAE6FD',
            brightness: 1.6,
          },
        },
        'golden-glow': {
          foliageColor: '#1E5631',
          colorModified: true,
          frostAmount: 0.08,
          topper: { type: 'golden-star', color: '#FACC15', scale: 1.05 },
          lighting: {
            enabled: true,
            style: 'golden-glow',
            colors: ['#FFD166', '#F59E0B'],
            color: '#FFD166',
            brightness: 1.7,
          },
        },
        'classic-red': {
          foliageColor: '#176B38',
          colorModified: false,
          frostAmount: 0.04,
          topper: { type: 'golden-star', color: '#FACC15', scale: 1.05 },
          lighting: {
            enabled: true,
            style: 'golden-glow',
            colors: ['#FFD166', '#FFF3D6'],
            color: '#FFD166',
            brightness: 1.65,
          },
        },
      };

      const preset = themeDefaults[themeId] || themeDefaults['classic-red'];
      const normalizedDecorations = Array.isArray(decorations)
        ? decorations.map((d, idx) => {
            const isInitial = Boolean(d.isInitialDecoration || !d.contributorId);
            return {
              ...d,
              decorationId: d.decorationId || d.id || `${id}-dec-${idx + 1}`,
              catalogId: d.catalogId || d.type || d.shape || d.decorationType || 'classic-bauble',
              sharedTreeId: id,
              isInitialDecoration: isInitial,
              contributorId: isInitial ? null : d.contributorId || SIMULATED_CURRENT_USER.id,
              contributorName: isInitial ? null : d.contributorName || SIMULATED_CURRENT_USER.name,
            };
          })
        : [];
      const activeContributorIds = Array.from(
        new Set(
          normalizedDecorations
            .filter((d) => !d.isInitialDecoration && d.contributorId)
            .map((d) => d.contributorId)
        )
      );

      const newTree = {
        id,
        sharedTreeId: id,
        shareId,
        linkedFromPersonal: Boolean(linkedFromPersonal),
        sourcePersonalTreeId: sourcePersonalTreeId || null,
        groupName: groupName.trim(),
        themeId: themeId || 'classic-red',
        themeLabel: themeLabel || 'Classic Red & Gold',
        ownerId: SIMULATED_CURRENT_USER.id,
        ownerName: SIMULATED_CURRENT_USER.name,
        visibility: visibility || 'private',
        published: visibility === 'public',
        lastUpdated: 'Just now',
        updatedAt: new Date().toISOString(),
        updatedTs: ts,
        treeConfiguration: treeConfiguration
          ? { ...treeConfiguration }
          : {
              treeStyle: themeId === 'winter-snow' ? 'snowy' : 'classic',
              foliageColor: preset.foliageColor,
              colorModified: preset.colorModified,
              trunkColor: '#4E3524',
              scale: 1,
              widthScale: 1,
              frostAmount: preset.frostAmount,
            },
        topper: topper ? { ...topper } : preset.topper,
        lighting: lighting ? { ...lighting } : preset.lighting,
        contributors: activeContributorIds,
        usedContributionUserIds: activeContributorIds,
        members: [
          {
            id: SIMULATED_CURRENT_USER.id,
            name: SIMULATED_CURRENT_USER.name,
            role: 'owner',
            joinedAt: new Date(ts).toISOString(),
          },
        ],
        decorations: normalizedDecorations,
        wishDecorations: [],
      };

      state.trees.unshift(newTree);
      state.activeSharedTreeId = id;
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    addGroupContribution(state, action) {
      const { sharedTreeId, decoration } = action.payload;
      const tree = state.trees.find((t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId);
      if (!tree || !decoration?.contributorId) return;

      const catalogId = getDecorationCatalogId(decoration);
      const check = validateSharedContribution({
        tree,
        contributorId: decoration.contributorId,
        catalogId,
      });
      if (!check.allowed) {
        state.lastRuleMessage = check.reason;
        return;
      }

      if (!Array.isArray(tree.contributors)) tree.contributors = [];
      if (!tree.contributors.includes(decoration.contributorId)) {
        tree.contributors.push(decoration.contributorId);
      }
      if (!Array.isArray(tree.contributions)) tree.contributions = [];
      const existingContrib = tree.contributions.find(
        (c) => c.participantId === decoration.contributorId || c.contributionId === decoration.contributorId
      );
      if (!existingContrib) {
        tree.contributions.push({
          id: decoration.contributorId,
          contributionId: decoration.contributorId,
          participantId: decoration.contributorId,
          status: 'editing',
          createdAt: new Date().toISOString(),
        });
      }

      if (catalogId === 'lights' && decoration.lightingConfig) {
        tree.lighting = {
          ...decoration.lightingConfig,
          enabled: true,
          contributorId: decoration.contributorId,
          contributionId: decoration.contributorId,
          decorationId: decoration.decorationId,
        };
      } else if (catalogId === 'topper' && decoration.topperConfig) {
        tree.topper = {
          ...decoration.topperConfig,
          contributorId: decoration.contributorId,
          contributionId: decoration.contributorId,
          decorationId: decoration.decorationId,
        };
      }

      // Ensure contributor is listed as an accepted member
      if (!Array.isArray(tree.members)) tree.members = [];
      if (!tree.members.some((m) => m.id === decoration.contributorId)) {
        tree.members.push({
          id: decoration.contributorId,
          name: decoration.contributorName || 'Friend',
          role: 'member',
          joinedAt: new Date().toISOString(),
        });
      }

      tree.decorations.push({
        ...decoration,
        sharedTreeId: tree.sharedTreeId,
        createdAt: decoration.createdAt || new Date().toISOString(),
      });
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    updateOwnContribution(state, action) {
      const { sharedTreeId, decorationId, contributorId, updates } = action.payload;
      const tree = state.trees.find((t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId);
      if (!tree) return;
      const contrib = (tree.contributions || []).find(
        (c) => c.participantId === contributorId || c.contributionId === contributorId
      );
      if (contrib?.status === 'completed') {
        state.lastRuleMessage = 'Your decoration is complete! Your contributions are now locked.';
        return;
      }
      const dec = tree.decorations.find((d) => d.decorationId === decorationId);
      if (!dec || dec.contributorId !== contributorId) {
        state.lastRuleMessage = 'You can only edit your own decoration on this shared tree.';
        return;
      }
      Object.assign(dec, updates);
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    removeOwnContribution(state, action) {
      const { sharedTreeId, decorationId, contributorId } = action.payload;
      const tree = state.trees.find((t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId);
      if (!tree) return;
      const contrib = (tree.contributions || []).find(
        (c) => c.participantId === contributorId || c.contributionId === contributorId
      );
      if (contrib?.status === 'completed') {
        state.lastRuleMessage = 'Your decoration is complete! Your contributions are now locked.';
        return;
      }
      const dec = tree.decorations.find((d) => d.decorationId === decorationId);
      if (!dec || dec.contributorId !== contributorId) {
        state.lastRuleMessage = 'You can only remove your own decoration on this shared tree.';
        return;
      }
      const removedCatalogId = getDecorationCatalogId(dec);
      tree.decorations = tree.decorations.filter((d) => d.decorationId !== decorationId);
      if (!tree.decorations.some((d) => d.contributorId === contributorId)) {
        tree.contributors = (tree.contributors || []).filter((id) => id !== contributorId);
      }
      if (removedCatalogId === 'lights') {
        tree.lighting = {
          ...(tree.lighting || {}),
          enabled: false,
          contributorId: null,
          contributionId: null,
          decorationId: null,
        };
      } else if (removedCatalogId === 'topper') {
        tree.topper = {
          ...(tree.topper || {}),
          type: 'none',
          contributorId: null,
          contributionId: null,
          decorationId: null,
        };
      }
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    finishLocalSharedContribution(state, action) {
      const { sharedTreeId, contributorId } = action.payload || {};
      const tree = state.trees.find((t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId);
      if (!tree || !contributorId) return;
      if (!Array.isArray(tree.contributions)) tree.contributions = [];
      const existing = tree.contributions.find(
        (c) => c.participantId === contributorId || c.contributionId === contributorId
      );
      const nowIso = new Date().toISOString();
      if (existing) {
        existing.status = 'completed';
        existing.completedAt = nowIso;
      } else {
        tree.contributions.push({
          id: contributorId,
          contributionId: contributorId,
          participantId: contributorId,
          status: 'completed',
          completedAt: nowIso,
          createdAt: nowIso,
        });
      }
      tree.lastUpdated = 'Just now';
      tree.updatedAt = nowIso;
      tree.updatedTs = Date.now();
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    updateSharedTreeConfig(state, action) {
      const {
        sharedTreeId,
        actorId,
        treeConfiguration,
        topper,
        lighting,
        themeId,
        themeLabel,
      } = action.payload;
      const tree = state.trees.find((t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId);
      if (!tree) return;
      if (!actorId || tree.ownerId !== actorId) {
        state.lastRuleMessage = 'Only the tree owner can customize tree configuration, topper, or lights.';
        return;
      }
      if (treeConfiguration) {
        tree.treeConfiguration = { ...tree.treeConfiguration, ...treeConfiguration };
      }
      if (topper) {
        tree.topper = { ...tree.topper, ...topper };
      }
      if (lighting) {
        tree.lighting = { ...tree.lighting, ...lighting };
      }
      if (themeId) tree.themeId = themeId;
      if (themeLabel) tree.themeLabel = themeLabel;
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    renameSharedTree(state, action) {
      const { id, groupName, actorId } = action.payload || {};
      const trimmed = String(groupName || '').trim();
      const tree = state.trees.find((t) => t.id === id || t.sharedTreeId === id);
      if (!tree || !trimmed) return;
      if (!actorId || tree.ownerId !== actorId) {
        state.lastRuleMessage = 'Only the tree owner can rename this tree.';
        return;
      }
      tree.groupName = trimmed.slice(0, 60);
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    duplicateSharedTree(state, action) {
      const { id, actorId, actorName } = action.payload || {};
      const src = state.trees.find((t) => t.id === id || t.sharedTreeId === id);
      if (!src) return;
      if (!actorId || src.ownerId !== actorId) {
        state.lastRuleMessage = 'Only the tree owner can duplicate this tree.';
        return;
      }
      const ts = Date.now();
      const rand = Math.random().toString(36).slice(2, 6);
      const copyName = `${src.groupName} (Copy)`.slice(0, 60);
      const newId = `shared-copy-${ts.toString(36)}-${rand}`;
      const nowIso = new Date().toISOString();
      const cloned = {
        ...src,
        id: newId,
        sharedTreeId: newId,
        shareId: `${newId}-share`,
        groupName: copyName,
        ownerId: actorId,
        ownerName: actorName || src.ownerName || SIMULATED_CURRENT_USER.name,
        visibility: 'private',
        published: false,
        linkedFromPersonal: false,
        contributors: [],
        usedContributionUserIds: [],
        decorations: [],
        wishDecorations: [],
        members: [
          {
            id: actorId,
            name: actorName || src.ownerName || SIMULATED_CURRENT_USER.name,
            role: 'owner',
            joinedAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
        updatedTs: ts,
        lastUpdated: 'Just now',
      };
      state.trees.unshift(cloned);
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    syncLinkedPersonalTree(state, action) {
      const {
        treeConfiguration,
        decorations,
        topper,
        lighting,
        themeId,
        themeLabel,
      } = action.payload || {};
      const tree = state.trees.find(
        (t) => t.linkedFromPersonal && t.ownerId === SIMULATED_CURRENT_USER.id
      );
      if (!tree) return;
      if (treeConfiguration) {
        tree.treeConfiguration = { ...tree.treeConfiguration, ...treeConfiguration };
      }
      if (Array.isArray(decorations)) {
        tree.decorations = decorations.map((d, i) => ({
          decorationId: d.decorationId || d.id || `dec-${Date.now()}-${i}`,
          sharedTreeId: tree.sharedTreeId,
          contributorId: d.contributorId || SIMULATED_CURRENT_USER.id,
          contributorName: d.contributorName || SIMULATED_CURRENT_USER.name,
          decorationType: d.decorationType || d.shape || 'bauble',
          name: d.name || 'Ornament',
          color: d.color || '#D92626',
          position: d.position || [0, 1.5, 0],
          rotation: d.rotation || [0, 0, 0],
          scale: d.scale ?? 0.16,
          metalness: d.metalness,
          roughness: d.roughness,
        }));
      }
      if (topper) tree.topper = { ...tree.topper, ...topper };
      if (lighting) tree.lighting = { ...tree.lighting, ...lighting };
      if (themeId) tree.themeId = themeId;
      if (themeLabel) tree.themeLabel = themeLabel;
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      persistSavedTrees(state.trees);
    },
    addGroupMember(state, action) {
      const { sharedTreeId, member } = action.payload;
      const tree = state.trees.find((t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId);
      if (!tree || !member?.id) return;
      if (!Array.isArray(tree.members)) tree.members = [];
      if (tree.members.some((m) => m.id === member.id)) return;
      tree.members.push({
        id: member.id,
        name: member.name || 'Friend',
        role: member.role || 'member',
        joinedAt: member.joinedAt || new Date().toISOString(),
      });
      persistSavedTrees(state.trees);
    },
    acceptInvitation(state, action) {
      const { sharedTreeId, email, member } = action.payload;
      const tree = state.trees.find((t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId);
      if (tree && member?.id) {
        if (!Array.isArray(tree.members)) tree.members = [];
        if (!tree.members.some((m) => m.id === member.id)) {
          tree.members.push({
            id: member.id,
            name: member.name || 'You',
            role: 'member',
            joinedAt: new Date().toISOString(),
          });
        }
        persistSavedTrees(state.trees);
      }
      if (email) {
        const normalized = email.trim().toLowerCase();
        state.pendingInvitations = state.pendingInvitations.map((inv) =>
          inv.sharedTreeId === sharedTreeId &&
          inv.email.toLowerCase() === normalized &&
          inv.status === 'pending'
            ? { ...inv, status: 'accepted', acceptedAt: new Date().toISOString() }
            : inv
        );
        persistPendingInvitations(state.pendingInvitations);
      }
    },
    declineInvitation(state, action) {
      state.pendingInvitations = state.pendingInvitations.map((inv) =>
        inv.id === action.payload ? { ...inv, status: 'declined' } : inv
      );
      persistPendingInvitations(state.pendingInvitations);
    },
    revokeInvitation(state, action) {
      const payload = action.payload;
      const invId = typeof payload === 'string' ? payload : payload?.id;
      const actorId = typeof payload === 'object' ? payload?.actorId : null;
      const targetInv = state.pendingInvitations.find((inv) => inv.id === invId);
      if (!targetInv) return;
      const tree = state.trees.find(
        (t) => t.sharedTreeId === targetInv.sharedTreeId || t.id === targetInv.sharedTreeId
      );
      if (!actorId || (tree && tree.ownerId !== actorId)) {
        state.lastRuleMessage = 'Only the tree owner can revoke invitations.';
        return;
      }
      state.pendingInvitations = state.pendingInvitations.map((inv) =>
        inv.id === invId ? { ...inv, status: 'revoked' } : inv
      );
      persistPendingInvitations(state.pendingInvitations);
    },
    addPendingInvitation(state, action) {
      const { sharedTreeId, email, actorId } = action.payload;
      const tree = state.trees.find(
        (t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId
      );
      if (actorId && tree && tree.ownerId !== actorId) {
        state.lastRuleMessage = 'Only the tree owner can send invitations.';
        return;
      }
      const normalized = email.trim().toLowerCase();
      if (!sharedTreeId || !normalized) return;

      const exists = state.pendingInvitations.some(
        (inv) =>
          inv.sharedTreeId === sharedTreeId &&
          inv.email.toLowerCase() === normalized
      );
      if (exists) return;

      state.pendingInvitations.unshift({
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sharedTreeId,
        email: normalized,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      persistPendingInvitations(state.pendingInvitations);
    },
    removePendingInvitation(state, action) {
      state.pendingInvitations = state.pendingInvitations.filter(
        (inv) => inv.id !== action.payload
      );
      persistPendingInvitations(state.pendingInvitations);
    },
    clearRuleMessage(state) {
      state.lastRuleMessage = null;
    },
    deleteSharedTree(state, action) {
      const payload = action.payload;
      const id = typeof payload === 'string' ? payload : payload?.id;
      const actorId = typeof payload === 'object' ? payload?.actorId : null;
      const tree = state.trees.find((t) => t.id === id || t.sharedTreeId === id);
      if (!tree) return;
      if (!actorId || tree.ownerId !== actorId) {
        state.lastRuleMessage = 'Only the tree owner can delete this tree.';
        return;
      }
      state.trees = state.trees.filter((t) => t.id !== tree.id);
      if (state.activeSharedTreeId === tree.id) {
        state.activeSharedTreeId = null;
      }
      state.lastRuleMessage = null;
      persistSavedTrees(state.trees);
    },
    addWishOrnament() {
      // Disabled: wishes remain text-only so they cannot bypass ornament contribution limits.
    },
    updateWishOrnament(state, action) {
      const { sharedTreeId, wishId, updates } = action.payload || {};
      const tree = state.trees.find(
        (t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId
      );
      if (!tree || !wishId || !Array.isArray(tree.wishDecorations)) return;

      const idx = tree.wishDecorations.findIndex((wd) => wd.wishId === wishId);
      if (idx === -1) return;

      tree.wishDecorations[idx] = {
        ...tree.wishDecorations[idx],
        ...updates,
      };
      persistSavedTrees(state.trees);
    },
    removeWishOrnament(state, action) {
      const { sharedTreeId, wishId } = action.payload || {};
      const tree = state.trees.find(
        (t) => t.sharedTreeId === sharedTreeId || t.id === sharedTreeId
      );
      if (!tree || !wishId || !Array.isArray(tree.wishDecorations)) return;

      const next = tree.wishDecorations.filter((wd) => wd.wishId !== wishId);
      if (next.length === tree.wishDecorations.length) return;

      tree.wishDecorations = next;
      persistSavedTrees(state.trees);
    },
    setCloudSharedTrees(state, action) {
      const cloudTrees = Array.isArray(action.payload) ? action.payload : [];
      state.cloudSyncActive = true;
      state.cloudLoading = false;
      state.cloudError = null;
      const existingById = new Map(state.trees.map((t) => [t.id, t]));
      state.trees = cloudTrees.map((ct) => {
        const prev = existingById.get(ct.id);
        const allowedIds = Array.isArray(ct.memberIds) ? new Set(ct.memberIds) : null;
        const prevMembers = (prev?.members || []).filter(
          (m) => !allowedIds || allowedIds.has(m.id || m.uid)
        );
        const mergedMembers =
          prevMembers.length > (ct.members?.length || 0)
            ? prevMembers
            : ct.members?.length > 0
              ? ct.members
              : prevMembers;
        // Preserve live decorations/members if already hydrated from subcollections
        return {
          ...ct,
          decorations:
            ct.decorations?.length > 0
              ? ct.decorations
              : prev?.decorations || [],
          members: mergedMembers,
        };
      });
    },
    upsertCloudSharedTree(state, action) {
      const incoming = action.payload;
      if (!incoming?.id) return;
      const idx = state.trees.findIndex((t) => t.id === incoming.id);
      if (idx === -1) {
        state.trees.unshift(incoming);
      } else {
        const prev = state.trees[idx];
        const allowedIds = Array.isArray(incoming.memberIds)
          ? new Set(incoming.memberIds)
          : null;
        const prevMembers = (prev?.members || []).filter(
          (m) => !allowedIds || allowedIds.has(m.id || m.uid)
        );
        const mergedMembers =
          prevMembers.length > (incoming.members?.length || 0)
            ? prevMembers
            : incoming.members?.length > 0
              ? incoming.members
              : prevMembers;
        state.trees[idx] = {
          ...prev,
          ...incoming,
          decorations:
            incoming.decorations?.length > 0 || prev?.decorations?.length === 0
              ? incoming.decorations || []
              : prev.decorations,
          members: mergedMembers,
        };
      }
    },
    setCloudTreeMembers(state, action) {
      const { treeId, members } = action.payload || {};
      if (!treeId || !Array.isArray(members)) return;
      const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
      if (tree) {
        tree.members = members;
        tree.memberIds = members.map((m) => m.id || m.uid).filter(Boolean);
      }
    },
    setCloudTreeOrnaments(state, action) {
      const { treeId, ornaments } = action.payload || {};
      if (!treeId || !Array.isArray(ornaments)) return;
      const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
      if (tree) {
        const pendingRemovedIds = new Set(
          Object.values(state.optimisticRemovals || {})
            .filter((r) => r?.treeId === tree.id || r?.treeId === tree.sharedTreeId)
            .map((r) => r.decorationId)
        );
        const byId = new Map();
        ornaments.forEach((o) => {
          const oid = o?.decorationId || o?.id;
          if (oid && !pendingRemovedIds.has(oid)) {
            byId.set(oid, { ...o, decorationId: oid, id: oid });
          }
        });
        // Preserve in-flight optimistic additions so snapshot updates don't cause flicker
        (tree.decorations || []).forEach((d) => {
          const did = d?.decorationId || d?.id;
          if (d?._optimistic && did && !byId.has(did)) {
            byId.set(did, d);
          }
        });
        tree.decorations = Array.from(byId.values());
        Object.values(state.pendingPositionUpdates || {}).forEach((pending) => {
          if (pending.treeId !== tree.id && pending.treeId !== tree.sharedTreeId) return;
          const decoration = tree.decorations.find(
            (item) => (item.decorationId || item.id) === pending.decorationId
          );
          if (!decoration) return;
          if (pending.latestPosition) decoration.position = pending.latestPosition;
          if (pending.latestRotation) decoration.rotation = pending.latestRotation;
        });
        tree.contributors = Array.from(
          new Set(tree.decorations.map((d) => d.contributorId).filter(Boolean))
        );
      }
    },
    setCloudTreeContributions(state, action) {
      const { treeId, contributions } = action.payload || {};
      if (!treeId || !Array.isArray(contributions)) return;
      const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
      if (tree) {
        tree.contributions = contributions;
        const usedSet = new Set(Array.isArray(tree.usedContributionUserIds) ? tree.usedContributionUserIds : []);
        contributions.forEach((c) => {
          if (c?.participantId) usedSet.add(c.participantId);
        });
        tree.usedContributionUserIds = Array.from(usedSet);
      }
    },
    setCloudInvitations(state, action) {
      const incoming = Array.isArray(action.payload) ? action.payload : [];
      const byId = new Map();
      incoming.forEach((inv) => {
        if (inv?.id) byId.set(inv.id, inv);
      });
      state.pendingInvitations = Array.from(byId.values());
    },
    mergeCloudInvitations(state, action) {
      const incoming = Array.isArray(action.payload) ? action.payload : [];
      const byId = new Map(state.pendingInvitations.map((i) => [i.id, i]));
      incoming.forEach((inv) => {
        if (inv?.id) byId.set(inv.id, inv);
      });
      state.pendingInvitations = Array.from(byId.values());
    },
    clearCloudSharedState(state) {
      state.cloudSyncActive = false;
      state.cloudLoading = false;
      state.cloudError = null;
      state.trees = loadSavedTrees() || DEFAULT_SHARED_TREES;
      state.pendingInvitations = loadPendingInvitations();
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(createCloudSharedTree.fulfilled, (state, action) => {
        const created = action.payload;
        if (!created?.id) return;
        const exists = state.trees.some((t) => t.id === created.id);
        if (!exists) {
          state.trees.unshift(created);
        }
        state.cloudError = null;
      })
      .addCase(createCloudSharedTree.rejected, (state, action) => {
        state.cloudError = action.payload || 'Could not create shared tree.';
      })
      .addCase(toggleCloudTreeVisibility.fulfilled, (state, action) => {
        const { id, visibility } = action.payload || {};
        const tree = state.trees.find((t) => t.id === id);
        if (tree) {
          tree.visibility = visibility;
          tree.published = visibility === 'public';
          if (visibility === 'private') {
            tree.leaderboardOptIn = false;
          }
        }
      })
      .addCase(toggleCloudLeaderboardOptIn.fulfilled, (state, action) => {
        const { id, leaderboardOptIn } = action.payload || {};
        const tree = state.trees.find((t) => t.id === id);
        if (tree) {
          tree.leaderboardOptIn = Boolean(leaderboardOptIn);
        }
      })
      .addCase(renameCloudSharedTree.fulfilled, (state, action) => {
        const { id, groupName } = action.payload || {};
        const tree = state.trees.find((t) => t.id === id);
        if (tree && groupName) {
          tree.groupName = groupName;
          tree.treeName = groupName;
        }
      })
      .addCase(deleteCloudSharedTree.fulfilled, (state, action) => {
        const { id } = action.payload || {};
        state.trees = state.trees.filter((t) => t.id !== id);
        if (state.activeSharedTreeId === id) {
          state.activeSharedTreeId = null;
        }
      })
      .addCase(createCloudInvitation.fulfilled, (state, action) => {
        const inv = action.payload;
        if (!inv?.id) return;
        const idx = state.pendingInvitations.findIndex((i) => i.id === inv.id);
        if (idx === -1) state.pendingInvitations.unshift(inv);
        else state.pendingInvitations[idx] = inv;
      })
      .addCase(revokeCloudInvitation.fulfilled, (state, action) => {
        const { id } = action.payload || {};
        const inv = state.pendingInvitations.find((i) => i.id === id);
        if (inv) inv.status = 'revoked';
      })
      .addCase(declineCloudInvitation.fulfilled, (state, action) => {
        const { id } = action.payload || {};
        const inv = state.pendingInvitations.find((i) => i.id === id);
        if (inv) inv.status = 'declined';
      })
      .addCase(acceptCloudInvitation.fulfilled, (state, action) => {
        const { treeId, memberId } = action.payload || {};
        if (!treeId || !memberId) return;
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        if (!tree) return;
        if (!Array.isArray(tree.memberIds)) tree.memberIds = [];
        if (!tree.memberIds.includes(memberId)) tree.memberIds.push(memberId);
        if (!Array.isArray(tree.members)) tree.members = [];
        if (!tree.members.some((m) => (m.id || m.uid) === memberId)) {
          tree.members.push({
            id: memberId,
            uid: memberId,
            name: 'You',
            role: 'member',
            joinedAt: new Date().toISOString(),
          });
        }
        tree.isMember = true;
      })
      .addCase(removeCloudTreeMember.fulfilled, (state, action) => {
        const { treeId, memberUid } = action.payload || {};
        const tree = state.trees.find((t) => t.id === treeId);
        if (tree) {
          tree.members = (tree.members || []).filter((m) => (m.id || m.uid) !== memberUid);
          tree.memberIds = (tree.memberIds || []).filter((id) => id !== memberUid);
        }
      })
      .addCase(leaveCloudSharedTree.fulfilled, (state, action) => {
        const { treeId } = action.payload || {};
        state.trees = state.trees.filter((t) => t.id !== treeId);
        if (state.activeSharedTreeId === treeId) {
          state.activeSharedTreeId = null;
        }
      })
      .addCase(submitCloudSharedContribution.pending, (state, action) => {
        const { treeId, decoration } = action.meta.arg || {};
        const reqId = action.meta.requestId;
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        if (!tree || !decoration) return;
        const tempId = decoration.decorationId || decoration.id || `opt-${reqId}`;
        if (!Array.isArray(tree.decorations)) tree.decorations = [];

        const prevLighting = tree.lighting ? { ...tree.lighting } : null;
        const prevTopper = tree.topper ? { ...tree.topper } : null;

        state.optimisticAdditions[reqId] = {
          treeId: tree.id,
          tempId,
          prevLighting,
          prevTopper,
          catalogId: decoration.catalogId,
        };

        if (!tree.decorations.some((d) => (d.decorationId || d.id) === tempId)) {
          tree.decorations.push({
            ...decoration,
            decorationId: tempId,
            id: tempId,
            _optimistic: true,
            _requestId: reqId,
          });
        }
        const uid = decoration.contributorId;
        if (uid) {
          if (!Array.isArray(tree.contributors)) tree.contributors = [];
          if (!tree.contributors.includes(uid)) tree.contributors.push(uid);
        }
        if (decoration.catalogId === 'lights' && decoration.lightingConfig) {
          tree.lighting = {
            ...decoration.lightingConfig,
            enabled: true,
            contributorId: uid,
            contributionId: uid,
            decorationId: tempId,
          };
        } else if (decoration.catalogId === 'topper' && decoration.topperConfig) {
          tree.topper = {
            ...decoration.topperConfig,
            contributorId: uid,
            contributionId: uid,
            decorationId: tempId,
          };
        }
        state.lastRuleMessage = null;
      })
      .addCase(submitCloudSharedContribution.fulfilled, (state, action) => {
        const { treeId, decoration } = action.payload || {};
        const reqId = action.meta.requestId;
        const pendingMeta = state.optimisticAdditions[reqId];
        delete state.optimisticAdditions[reqId];

        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        if (!tree || !decoration) return;
        const decId = decoration.decorationId || decoration.id;
        if (!Array.isArray(tree.decorations)) tree.decorations = [];

        // Replace optimistic placeholder with authoritative server decoration
        tree.decorations = tree.decorations.filter(
          (d) =>
            d._requestId !== reqId &&
            (pendingMeta ? (d.decorationId || d.id) !== pendingMeta.tempId : true)
        );
        if (!tree.decorations.some((d) => (d.decorationId || d.id) === decId)) {
          tree.decorations.push({ ...decoration, decorationId: decId, id: decId });
        }
        const uid = decoration.contributorId;
        if (uid) {
          if (!Array.isArray(tree.contributors)) tree.contributors = [];
          if (!tree.contributors.includes(uid)) tree.contributors.push(uid);
          if (!Array.isArray(tree.contributions)) tree.contributions = [];
          const existingContrib = tree.contributions.find(
            (c) => c.participantId === uid || c.contributionId === uid
          );
          if (!existingContrib) {
            tree.contributions.push({
              id: uid,
              contributionId: uid,
              participantId: uid,
              status: 'editing',
              createdAt: new Date().toISOString(),
            });
          }
        }
        if (decoration.catalogId === 'lights') {
          tree.lighting = {
            ...(tree.lighting || {}),
            ...(decoration.lightingConfig || {}),
            enabled: true,
            contributorId: uid,
            contributionId: uid,
            decorationId: decId,
          };
        } else if (decoration.catalogId === 'topper') {
          tree.topper = {
            ...(tree.topper || {}),
            ...(decoration.topperConfig || {}),
            contributorId: uid,
            contributionId: uid,
            decorationId: decId,
          };
        }
        state.lastRuleMessage = null;
      })
      .addCase(submitCloudSharedContribution.rejected, (state, action) => {
        const reqId = action.meta.requestId;
        const pendingMeta = state.optimisticAdditions[reqId];
        delete state.optimisticAdditions[reqId];
        if (pendingMeta) {
          const tree = state.trees.find(
            (t) => t.id === pendingMeta.treeId || t.sharedTreeId === pendingMeta.treeId
          );
          if (tree) {
            tree.decorations = (tree.decorations || []).filter(
              (d) =>
                d._requestId !== reqId &&
                (d.decorationId || d.id) !== pendingMeta.tempId
            );
            if (pendingMeta.catalogId === 'lights') {
              tree.lighting = pendingMeta.prevLighting || { enabled: false };
            } else if (pendingMeta.catalogId === 'topper') {
              tree.topper = pendingMeta.prevTopper || { type: 'none' };
            }
          }
        }
        state.lastRuleMessage = action.payload || 'Could not save your contribution.';
      })
      .addCase(updateCloudSharedContribution.pending, (state, action) => {
        const { treeId, decorationId, updates } = action.meta.arg || {};
        if (!Array.isArray(updates?.position)) return;
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        const decoration = tree?.decorations?.find(
          (d) => (d.decorationId || d.id) === decorationId
        );
        if (!decoration) return;

        const key = JSON.stringify([treeId, decorationId]);
        let pending = state.pendingPositionUpdates[key];
        if (!pending) {
          pending = {
            treeId,
            decorationId,
            basePosition: Array.isArray(decoration.position)
              ? [...decoration.position]
              : decoration.position,
            baseRotation: Array.isArray(decoration.rotation)
              ? [...decoration.rotation]
              : decoration.rotation,
            requests: [],
          };
          state.pendingPositionUpdates[key] = pending;
        }
        pending.requests.push(action.meta.requestId);
        pending.latestRequestId = action.meta.requestId;
        pending.latestPosition = [...updates.position];
        if (Array.isArray(updates.rotation)) {
          pending.latestRotation = [...updates.rotation];
        }
        decoration.position = [...updates.position];
        if (Array.isArray(updates.rotation)) decoration.rotation = [...updates.rotation];
      })
      .addCase(updateCloudSharedContribution.fulfilled, (state, action) => {
        const { treeId, decorationId, updates } = action.payload || {};
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        const requestId = action.meta.requestId;
        const key = JSON.stringify([treeId, decorationId]);
        const pending = state.pendingPositionUpdates[key];
        const isLatestPositionRequest = pending?.latestRequestId === requestId;
        const dec = tree?.decorations?.find(
          (d) => (d.decorationId || d.id) === decorationId
        );
        if (dec && updates) {
          const { position, rotation, ...otherUpdates } = updates;
          Object.assign(dec, otherUpdates);
          if (Array.isArray(position) && (!pending || isLatestPositionRequest)) {
            dec.position = position;
          } else if (Array.isArray(position) && pending) {
            pending.basePosition = [...position];
          }
          if (Array.isArray(rotation) && (!pending || isLatestPositionRequest)) {
            dec.rotation = rotation;
          } else if (Array.isArray(rotation) && pending) {
            pending.baseRotation = [...rotation];
          }
        }
        if (pending) {
          pending.requests = pending.requests.filter((id) => id !== requestId);
          if (pending.requests.length === 0) {
            delete state.pendingPositionUpdates[key];
          } else {
            const latestRequestId = pending.requests[pending.requests.length - 1];
            pending.latestRequestId = latestRequestId;
            if (dec) {
              if (pending.latestPosition) dec.position = pending.latestPosition;
              if (pending.latestRotation) dec.rotation = pending.latestRotation;
            }
          }
        }
        if (updates?.lightingConfig) {
          tree.lighting = { ...(tree.lighting || {}), ...updates.lightingConfig, enabled: true };
        }
        if (updates?.topperConfig) {
          tree.topper = { ...(tree.topper || {}), ...updates.topperConfig };
        }
        state.lastRuleMessage = null;
      })
      .addCase(updateCloudSharedContribution.rejected, (state, action) => {
        const { treeId, decorationId } = action.meta.arg || {};
        const key = JSON.stringify([treeId, decorationId]);
        const pending = state.pendingPositionUpdates[key];
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        const dec = tree?.decorations?.find(
          (d) => (d.decorationId || d.id) === decorationId
        );
        if (pending) {
          pending.requests = pending.requests.filter((id) => id !== action.meta.requestId);
          if (pending.requests.length === 0) {
            if (dec) {
              dec.position = pending.basePosition;
              if (pending.baseRotation) dec.rotation = pending.baseRotation;
            }
            delete state.pendingPositionUpdates[key];
          } else {
            pending.latestRequestId = pending.requests[pending.requests.length - 1];
            if (dec) {
              dec.position = pending.latestPosition || pending.basePosition;
              if (pending.latestRotation || pending.baseRotation) {
                dec.rotation = pending.latestRotation || pending.baseRotation;
              }
            }
          }
        }
        state.lastRuleMessage = action.payload || 'Could not update your decoration.';
      })
      .addCase(removeCloudSharedContribution.pending, (state, action) => {
        const { treeId, decorationId, contributorId } = action.meta.arg || {};
        const reqId = action.meta.requestId;
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        if (!tree || !decorationId) return;

        const removedDec = (tree.decorations || []).find(
          (d) => (d.decorationId || d.id) === decorationId
        );
        if (!removedDec) return;

        const removedCatalogId = removedDec?.catalogId || removedDec?.decorationType;
        state.optimisticRemovals[reqId] = {
          treeId: tree.id,
          decorationId,
          decoration: { ...removedDec },
          prevLighting: tree.lighting ? { ...tree.lighting } : null,
          prevTopper: tree.topper ? { ...tree.topper } : null,
          removedCatalogId,
        };

        tree.decorations = (tree.decorations || []).filter(
          (d) => (d.decorationId || d.id) !== decorationId
        );
        if (
          contributorId &&
          !tree.decorations.some((d) => d.contributorId === contributorId)
        ) {
          tree.contributors = (tree.contributors || []).filter((id) => id !== contributorId);
        }
        if (removedCatalogId === 'lights') {
          tree.lighting = {
            ...(tree.lighting || {}),
            enabled: false,
            contributorId: null,
            contributionId: null,
            decorationId: null,
          };
        } else if (removedCatalogId === 'topper') {
          tree.topper = {
            ...(tree.topper || {}),
            type: 'none',
            contributorId: null,
            contributionId: null,
            decorationId: null,
          };
        }
        state.lastRuleMessage = null;
      })
      .addCase(removeCloudSharedContribution.fulfilled, (state, action) => {
        delete state.optimisticRemovals[action.meta.requestId];
        const { treeId, decorationId, contributorId } = action.payload || {};
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        if (!tree) return;
        tree.decorations = (tree.decorations || []).filter(
          (d) => (d.decorationId || d.id) !== decorationId
        );
        if (
          contributorId &&
          !tree.decorations.some((d) => d.contributorId === contributorId)
        ) {
          tree.contributors = (tree.contributors || []).filter((id) => id !== contributorId);
        }
        state.lastRuleMessage = null;
      })
      .addCase(removeCloudSharedContribution.rejected, (state, action) => {
        const reqId = action.meta.requestId;
        const snapshot = state.optimisticRemovals[reqId];
        delete state.optimisticRemovals[reqId];
        if (snapshot) {
          const tree = state.trees.find(
            (t) => t.id === snapshot.treeId || t.sharedTreeId === snapshot.treeId
          );
          if (tree) {
            if (!Array.isArray(tree.decorations)) tree.decorations = [];
            if (!tree.decorations.some((d) => (d.decorationId || d.id) === snapshot.decorationId)) {
              tree.decorations.push(snapshot.decoration);
            }
            if (
              snapshot.decoration?.contributorId &&
              !(tree.contributors || []).includes(snapshot.decoration.contributorId)
            ) {
              if (!Array.isArray(tree.contributors)) tree.contributors = [];
              tree.contributors.push(snapshot.decoration.contributorId);
            }
            if (snapshot.removedCatalogId === 'lights' && snapshot.prevLighting) {
              tree.lighting = snapshot.prevLighting;
            } else if (snapshot.removedCatalogId === 'topper' && snapshot.prevTopper) {
              tree.topper = snapshot.prevTopper;
            }
          }
        }
        state.lastRuleMessage = action.payload || 'Could not remove your decoration.';
      })
      .addCase(finishCloudSharedContribution.fulfilled, (state, action) => {
        const { treeId, contributorId, status, completedAt } = action.payload || {};
        const tree = state.trees.find((t) => t.id === treeId || t.sharedTreeId === treeId);
        if (!tree || !contributorId) return;
        if (!Array.isArray(tree.contributions)) tree.contributions = [];
        const existing = tree.contributions.find(
          (c) => c.participantId === contributorId || c.contributionId === contributorId
        );
        if (existing) {
          existing.status = status || 'completed';
          existing.completedAt = completedAt;
        } else {
          tree.contributions.push({
            id: contributorId,
            contributionId: contributorId,
            participantId: contributorId,
            status: status || 'completed',
            completedAt,
          });
        }
        state.lastRuleMessage = null;
      })
      .addCase(finishCloudSharedContribution.rejected, (state, action) => {
        state.lastRuleMessage = action.payload || 'Could not finalize your decoration.';
      })
      .addCase(updateCloudSharedTreeConfig.fulfilled, (state, action) => {
        const {
          sharedTreeId,
          treeConfiguration,
          topper,
          lighting,
          themeId,
          themeLabel,
        } = action.payload || {};
        const tree = state.trees.find(
          (t) => t.id === sharedTreeId || t.sharedTreeId === sharedTreeId
        );
        if (!tree) return;
        if (treeConfiguration) {
          tree.treeConfiguration = { ...tree.treeConfiguration, ...treeConfiguration };
        }
        if (topper) {
          tree.topper = { ...tree.topper, ...topper };
        }
        if (lighting) {
          tree.lighting = { ...tree.lighting, ...lighting };
        }
        if (themeId) tree.themeId = themeId;
        if (themeLabel) tree.themeLabel = themeLabel;
        tree.lastUpdated = 'Synced';
        tree.updatedAt = new Date().toISOString();
        tree.updatedTs = Date.now();
        state.lastRuleMessage = null;
      })
      .addCase(updateCloudSharedTreeConfig.rejected, (state, action) => {
        state.lastRuleMessage = action.payload || 'Could not save shared tree settings.';
      });
  },
});

export const {
  setActiveSharedTree,
  clearActiveSharedTree,
  toggleTreeVisibility,
  addSharedTree,
  addGroupContribution,
  updateOwnContribution,
  removeOwnContribution,
  finishLocalSharedContribution,
  updateSharedTreeConfig,
  renameSharedTree,
  duplicateSharedTree,
  syncLinkedPersonalTree,
  addGroupMember,
  acceptInvitation,
  declineInvitation,
  revokeInvitation,
  addPendingInvitation,
  removePendingInvitation,
  clearRuleMessage,
  deleteSharedTree,
  addWishOrnament,
  updateWishOrnament,
  removeWishOrnament,
  setCloudSharedTrees,
  upsertCloudSharedTree,
  setCloudTreeMembers,
  setCloudTreeOrnaments,
  setCloudTreeContributions,
  setCloudInvitations,
  mergeCloudInvitations,
  clearCloudSharedState,
} = savedTreesSlice.actions;

export const selectSavedTrees = (state) => state.savedTrees.trees;
export const selectPublicSharedTrees = createSelector(
  [selectSavedTrees],
  (trees) => trees.filter((t) => t.visibility === 'public')
);
export const selectActiveSharedTreeId = (state) =>
  state.savedTrees.activeSharedTreeId;
export const selectPendingInvitations = (state) =>
  state.savedTrees.pendingInvitations;
export const selectSavedTreesRuleMessage = (state) =>
  state.savedTrees.lastRuleMessage;
export const selectSharedCloudSyncActive = (state) =>
  Boolean(state.savedTrees.cloudSyncActive);

export default savedTreesSlice.reducer;
