import { createSelector, createSlice } from '@reduxjs/toolkit';
import {
  DEFAULT_SHARED_INVITATIONS,
  DEFAULT_SHARED_TREES,
  SIMULATED_CURRENT_USER,
} from '../../data/mockSharedTreesData';
import {
  countDecorationType,
  getDecorationCatalogId,
  MAX_ORNAMENTS_PER_TYPE,
} from '../../utils/contributionRules';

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
  lastRuleMessage: null,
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
      } = action.payload;
      if (!groupName || !groupName.trim()) return;

      if (linkedFromPersonal) {
        const existingLinked = state.trees.find(
          (t) => t.linkedFromPersonal && t.ownerId === SIMULATED_CURRENT_USER.id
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
        ? decorations.map((d, idx) => ({
            ...d,
            decorationId: d.decorationId || d.id || `${id}-dec-${idx + 1}`,
            sharedTreeId: id,
            contributorId: d.contributorId || SIMULATED_CURRENT_USER.id,
            contributorName: d.contributorName || SIMULATED_CURRENT_USER.name,
          }))
        : [];

      const newTree = {
        id,
        sharedTreeId: id,
        shareId,
        linkedFromPersonal: Boolean(linkedFromPersonal),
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
        contributors: normalizedDecorations.length > 0 ? [SIMULATED_CURRENT_USER.id] : [],
        usedContributionUserIds:
          normalizedDecorations.length > 0 ? [SIMULATED_CURRENT_USER.id] : [],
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

      const usedIds = Array.isArray(tree.usedContributionUserIds)
        ? tree.usedContributionUserIds
        : tree.contributors;

      if (
        usedIds.includes(decoration.contributorId) ||
        tree.contributors.includes(decoration.contributorId)
      ) {
        state.lastRuleMessage =
          'One friend can only add one decoration to this shared tree.';
        return;
      }

      const catalogId = getDecorationCatalogId(decoration);
      if (catalogId && countDecorationType(tree.decorations, catalogId) >= MAX_ORNAMENTS_PER_TYPE) {
        state.lastRuleMessage = `Maximum ${MAX_ORNAMENTS_PER_TYPE} of this ornament type reached on this tree.`;
        return;
      }

      if (!Array.isArray(tree.usedContributionUserIds)) {
        tree.usedContributionUserIds = [...tree.contributors];
      }
      tree.usedContributionUserIds.push(decoration.contributorId);
      tree.contributors.push(decoration.contributorId);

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
      const dec = tree.decorations.find((d) => d.decorationId === decorationId);
      if (!dec || dec.contributorId !== contributorId) {
        state.lastRuleMessage = 'You can only remove your own decoration on this shared tree.';
        return;
      }
      // Keep contributorId in usedContributionUserIds so removing own decoration does NOT restore a slot
      if (!Array.isArray(tree.usedContributionUserIds)) {
        tree.usedContributionUserIds = [...tree.contributors];
      }
      if (!tree.usedContributionUserIds.includes(contributorId)) {
        tree.usedContributionUserIds.push(contributorId);
      }
      tree.decorations = tree.decorations.filter((d) => d.decorationId !== decorationId);
      tree.contributors = tree.contributors.filter((id) => id !== contributorId);
      tree.lastUpdated = 'Just now';
      tree.updatedAt = new Date().toISOString();
      tree.updatedTs = Date.now();
      state.lastRuleMessage = 'Decoration removed. Your single contribution slot for this tree has already been used.';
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

export default savedTreesSlice.reducer;
