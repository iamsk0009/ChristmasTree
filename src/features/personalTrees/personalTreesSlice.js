import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import {
  createTreeDocument,
  deletePersonalTreeWithOrnaments,
  getTreeById,
  getUserPersonalTrees,
  updateTreeDocument,
} from '../../services/firebase/treeService';
import {
  getTreeOrnaments,
  syncPersonalTreeOrnaments,
} from '../../services/firebase/ornamentService';
import { hydrateTree } from '../tree/treeSlice';
import { hydrateOrnaments } from '../ornaments/ornamentSlice';
import { hydrateTopper } from '../topper/topperSlice';
import { hydrateEnvironment } from '../environment/environmentSlice';
import {
  deletePersonalWorkspaceSnapshot,
  savePersonalWorkspaceSnapshot,
} from '../../utils/personalWorkspaceStorage';

const ACTIVE_PERSONAL_TREE_KEY = 'christmastree_active_personal_id_v1';
const MIGRATED_PERSONAL_KEY = 'christmastree_migrated_personal_v1';

function loadActivePersonalId() {
  try {
    return localStorage.getItem(ACTIVE_PERSONAL_TREE_KEY) || null;
  } catch {
    return null;
  }
}

function saveActivePersonalId(id) {
  try {
    if (id) localStorage.setItem(ACTIVE_PERSONAL_TREE_KEY, id);
    else localStorage.removeItem(ACTIVE_PERSONAL_TREE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function loadMigratedUids() {
  try {
    const raw = localStorage.getItem(MIGRATED_PERSONAL_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMigratedUid(uid) {
  try {
    const current = loadMigratedUids();
    if (!current.includes(uid)) {
      localStorage.setItem(MIGRATED_PERSONAL_KEY, JSON.stringify([...current, uid]));
    }
  } catch {
    // Ignore storage errors
  }
}

export const fetchUserPersonalTrees = createAsyncThunk(
  'personalTrees/fetchUserPersonalTrees',
  async (uid, { rejectWithValue }) => {
    try {
      return await getUserPersonalTrees(uid);
    } catch (err) {
      return rejectWithValue(err.message || 'Could not load your personal trees.');
    }
  }
);

export const createCloudPersonalTree = createAsyncThunk(
  'personalTrees/createCloudPersonalTree',
  async (
    { uid, ownerName, treeName, tree, ornaments, topper, environment, id },
    { rejectWithValue }
  ) => {
    try {
      const items = Array.isArray(ornaments?.items)
        ? ornaments.items.filter((i) => i?.status !== 'deleted')
        : [];
      const created = await createTreeDocument(uid, {
        id,
        isShared: false,
        visibility: 'private',
        ownerName,
        treeName: treeName || 'My Christmas Tree',
        treeType: tree?.type || 'classic',
        themeId: environment?.preset || 'classic-red',
        ornamentCount: items.length,
        environment: {
          preset: environment?.preset || 'classic-red',
          snowfallEnabled: Boolean(environment?.snowfallEnabled),
        },
        treeConfiguration: {
          type: tree?.type || 'classic',
          styleId: tree?.styleId || 'classic-tree',
          color: tree?.color || '#176B38',
          colorModified: Boolean(tree?.colorModified),
          trunkColor: tree?.trunkColor || '#4e3524',
          trunkColorModified: Boolean(tree?.trunkColorModified),
          scale: tree?.scale ?? 1,
          widthScale: tree?.widthScale ?? 1,
          frostAmount: tree?.frostAmount ?? 0,
          branchDensity: tree?.branchDensity ?? 1,
          showTrunk: tree?.showTrunk ?? true,
          rotationY: tree?.rotationY ?? 0,
        },
        topper: {
          type: topper?.type || 'none',
          color: topper?.color || '#FACC15',
          colorModified: Boolean(topper?.colorModified),
          scale: topper?.scale ?? 1,
          rotationY: topper?.rotationY ?? 0,
          glowIntensity: topper?.glowIntensity ?? 1.2,
        },
        lighting: ornaments?.lights || {},
      });

      if (items.length > 0) {
        await syncPersonalTreeOrnaments(created.id, items);
      }
      saveActivePersonalId(created.id);
      savePersonalWorkspaceSnapshot(created.id, {
        tree: created.treeConfiguration,
        ornaments: { items, lights: created.lighting },
        topper: created.topper,
        environment: created.environment,
      });
      return { ...created, ornamentCount: items.length };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not create personal tree in cloud.');
    }
  }
);

export const saveCloudPersonalTree = createAsyncThunk(
  'personalTrees/saveCloudPersonalTree',
  async (
    { treeId, treeName, tree, ornaments, topper, environment },
    { rejectWithValue }
  ) => {
    try {
      const items = Array.isArray(ornaments?.items)
        ? ornaments.items.filter((i) => i?.status !== 'deleted')
        : [];
      const updated = await updateTreeDocument(treeId, {
        ...(treeName ? { treeName } : {}),
        treeType: tree?.type || 'classic',
        themeId: environment?.preset || 'classic-red',
        ornamentCount: items.length,
        environment: {
          preset: environment?.preset || 'classic-red',
          snowfallEnabled: Boolean(environment?.snowfallEnabled),
        },
        treeConfiguration: {
          type: tree?.type || 'classic',
          styleId: tree?.styleId || 'classic-tree',
          color: tree?.color || '#176B38',
          colorModified: Boolean(tree?.colorModified),
          trunkColor: tree?.trunkColor || '#4e3524',
          trunkColorModified: Boolean(tree?.trunkColorModified),
          scale: tree?.scale ?? 1,
          widthScale: tree?.widthScale ?? 1,
          frostAmount: tree?.frostAmount ?? 0,
          branchDensity: tree?.branchDensity ?? 1,
          showTrunk: tree?.showTrunk ?? true,
          rotationY: tree?.rotationY ?? 0,
        },
        topper: {
          type: topper?.type || 'none',
          color: topper?.color || '#FACC15',
          colorModified: Boolean(topper?.colorModified),
          scale: topper?.scale ?? 1,
          rotationY: topper?.rotationY ?? 0,
          glowIntensity: topper?.glowIntensity ?? 1.2,
        },
        lighting: ornaments?.lights || {},
      });

      await syncPersonalTreeOrnaments(treeId, items);
      savePersonalWorkspaceSnapshot(treeId, {
        tree: updated.treeConfiguration || tree,
        ornaments: { items, lights: ornaments?.lights || {} },
        topper: updated.topper || topper,
        environment: updated.environment || environment,
      });
      return { ...updated, ornamentCount: items.length };
    } catch (err) {
      return rejectWithValue(err.message || 'Cloud save failed.');
    }
  }
);

export const loadCloudPersonalTree = createAsyncThunk(
  'personalTrees/loadCloudPersonalTree',
  async (treeId, { dispatch, rejectWithValue }) => {
    try {
      const treeDoc = await getTreeById(treeId);
      if (!treeDoc || treeDoc.isShared) {
        return rejectWithValue('Personal tree not found or access denied.');
      }
      const ornaments = await getTreeOrnaments(treeId);

      dispatch(hydrateTree(treeDoc.treeConfiguration || {}));
      dispatch(
        hydrateOrnaments({
          items: ornaments,
          lights: treeDoc.lighting || {},
        })
      );
      dispatch(hydrateTopper(treeDoc.topper || {}));
      dispatch(
        hydrateEnvironment(
          treeDoc.environment || { preset: treeDoc.themeId || 'classic-red' }
        )
      );

      saveActivePersonalId(treeDoc.id);
      savePersonalWorkspaceSnapshot(treeDoc.id, {
        tree: treeDoc.treeConfiguration || {},
        ornaments: { items: ornaments, lights: treeDoc.lighting || {} },
        topper: treeDoc.topper || {},
        environment: treeDoc.environment || { preset: treeDoc.themeId || 'classic-red' },
      });
      return { ...treeDoc, ornamentCount: ornaments.length };
    } catch (err) {
      return rejectWithValue(err.message || 'Could not load personal tree from cloud.');
    }
  }
);

export const renameCloudPersonalTree = createAsyncThunk(
  'personalTrees/renameCloudPersonalTree',
  async ({ treeId, treeName }, { rejectWithValue }) => {
    try {
      return await updateTreeDocument(treeId, { treeName });
    } catch (err) {
      return rejectWithValue(err.message || 'Could not rename personal tree.');
    }
  }
);

export const deleteCloudPersonalTree = createAsyncThunk(
  'personalTrees/deleteCloudPersonalTree',
  async (treeId, { rejectWithValue }) => {
    try {
      await deletePersonalTreeWithOrnaments(treeId);
      deletePersonalWorkspaceSnapshot(treeId);
      if (loadActivePersonalId() === treeId) {
        saveActivePersonalId(null);
      }
      return treeId;
    } catch (err) {
      return rejectWithValue(err.message || 'Could not delete personal tree.');
    }
  }
);

export const migrateLocalPersonalTreeToCloud = createAsyncThunk(
  'personalTrees/migrateLocalPersonalTreeToCloud',
  async (
    { uid, ownerName, localTree, localOrnaments, localTopper, localEnv },
    { rejectWithValue }
  ) => {
    try {
      // Deterministic ID per user prevents duplicate uploads on retry/refresh
      const deterministicId = `personal-local-${uid.slice(0, 16)}`;
      const existing = await getTreeById(deterministicId);
      if (existing) {
        saveMigratedUid(uid);
        return { uid, tree: existing, alreadyExisted: true };
      }

      const created = await createTreeDocument(uid, {
        id: deterministicId,
        isShared: false,
        visibility: 'private',
        ownerName: ownerName || 'You',
        treeName: 'My Local Backup Tree',
        treeType: localTree?.type || 'classic',
        themeId: localEnv?.preset || 'classic-red',
        environment: localEnv || { preset: 'classic-red', snowfallEnabled: false },
        treeConfiguration: localTree || {},
        topper: localTopper || {},
        lighting: localOrnaments?.lights || {},
      });

      const items = Array.isArray(localOrnaments?.items) ? localOrnaments.items : [];
      if (items.length > 0) {
        await syncPersonalTreeOrnaments(created.id, items);
      }

      saveMigratedUid(uid);
      return {
        uid,
        tree: { ...created, ornamentCount: items.length },
        alreadyExisted: false,
      };
    } catch (err) {
      return rejectWithValue(err.message || 'Local tree migration failed.');
    }
  }
);

const initialState = {
  items: [],
  activePersonalTreeId: loadActivePersonalId(),
  loading: false,
  treeLoading: false,
  error: null,
  cloudSaveStatus: 'idle', // 'idle' | 'saving' | 'saved_cloud' | 'saved_local_only' | 'error'
  cloudSaveError: null,
  migrationStatus: 'idle', // 'idle' | 'migrating' | 'migrated' | 'error'
  migrationError: null,
  migratedUids: loadMigratedUids(),
};

const personalTreesSlice = createSlice({
  name: 'personalTrees',
  initialState,
  reducers: {
    setActivePersonalTreeId(state, action) {
      state.activePersonalTreeId = action.payload || null;
      saveActivePersonalId(state.activePersonalTreeId);
    },
    setCloudSaveLocalOnly(state, action) {
      state.cloudSaveStatus = 'saved_local_only';
      state.cloudSaveError = action.payload || null;
    },
    clearCloudSaveStatus(state) {
      state.cloudSaveStatus = 'idle';
      state.cloudSaveError = null;
    },
    resetPersonalTreesSession(state) {
      state.items = [];
      state.activePersonalTreeId = null;
      state.loading = false;
      state.treeLoading = false;
      state.error = null;
      state.cloudSaveStatus = 'idle';
      state.cloudSaveError = null;
      saveActivePersonalId(null);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUserPersonalTrees.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserPersonalTrees.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload || [];
      })
      .addCase(fetchUserPersonalTrees.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || 'Failed to load personal trees.';
      })
      .addCase(createCloudPersonalTree.pending, (state) => {
        state.cloudSaveStatus = 'saving';
        state.cloudSaveError = null;
      })
      .addCase(createCloudPersonalTree.fulfilled, (state, action) => {
        state.cloudSaveStatus = 'saved_cloud';
        state.activePersonalTreeId = action.payload.id;
        state.items = [
          action.payload,
          ...state.items.filter((t) => t.id !== action.payload.id),
        ];
      })
      .addCase(createCloudPersonalTree.rejected, (state, action) => {
        state.cloudSaveStatus = 'error';
        state.cloudSaveError = action.payload || 'Cloud creation failed.';
      })
      .addCase(saveCloudPersonalTree.pending, (state) => {
        state.cloudSaveStatus = 'saving';
        state.cloudSaveError = null;
      })
      .addCase(saveCloudPersonalTree.fulfilled, (state, action) => {
        state.cloudSaveStatus = 'saved_cloud';
        const idx = state.items.findIndex((t) => t.id === action.payload.id);
        if (idx !== -1) {
          state.items[idx] = { ...state.items[idx], ...action.payload };
        }
      })
      .addCase(saveCloudPersonalTree.rejected, (state, action) => {
        state.cloudSaveStatus = 'error';
        state.cloudSaveError = action.payload || 'Cloud save failed.';
      })
      .addCase(loadCloudPersonalTree.pending, (state) => {
        state.treeLoading = true;
        state.error = null;
      })
      .addCase(loadCloudPersonalTree.fulfilled, (state, action) => {
        state.treeLoading = false;
        state.activePersonalTreeId = action.payload.id;
        const idx = state.items.findIndex((t) => t.id === action.payload.id);
        if (idx !== -1) {
          state.items[idx] = { ...state.items[idx], ...action.payload };
        } else {
          state.items.unshift(action.payload);
        }
      })
      .addCase(loadCloudPersonalTree.rejected, (state, action) => {
        state.treeLoading = false;
        state.error = action.payload || 'Failed to load personal tree.';
      })
      .addCase(renameCloudPersonalTree.fulfilled, (state, action) => {
        const idx = state.items.findIndex((t) => t.id === action.payload.id);
        if (idx !== -1) {
          state.items[idx] = { ...state.items[idx], ...action.payload };
        }
      })
      .addCase(deleteCloudPersonalTree.fulfilled, (state, action) => {
        state.items = state.items.filter((t) => t.id !== action.payload);
        if (state.activePersonalTreeId === action.payload) {
          state.activePersonalTreeId = null;
        }
      })
      .addCase(migrateLocalPersonalTreeToCloud.pending, (state) => {
        state.migrationStatus = 'migrating';
        state.migrationError = null;
      })
      .addCase(migrateLocalPersonalTreeToCloud.fulfilled, (state, action) => {
        state.migrationStatus = 'migrated';
        if (!state.migratedUids.includes(action.payload.uid)) {
          state.migratedUids.push(action.payload.uid);
        }
        if (action.payload.tree) {
          const exists = state.items.some((t) => t.id === action.payload.tree.id);
          if (!exists) state.items.unshift(action.payload.tree);
        }
      })
      .addCase(migrateLocalPersonalTreeToCloud.rejected, (state, action) => {
        state.migrationStatus = 'error';
        state.migrationError = action.payload || 'Migration failed.';
      });
  },
});

export const {
  setActivePersonalTreeId,
  setCloudSaveLocalOnly,
  clearCloudSaveStatus,
  resetPersonalTreesSession,
} = personalTreesSlice.actions;

export const selectPersonalTrees = (state) => state.personalTrees?.items || [];
export const selectActivePersonalTreeId = (state) =>
  state.personalTrees?.activePersonalTreeId || null;
export const selectPersonalTreesLoading = (state) =>
  Boolean(state.personalTrees?.loading);
export const selectPersonalTreeLoading = (state) =>
  Boolean(state.personalTrees?.treeLoading);
export const selectPersonalTreesError = (state) =>
  state.personalTrees?.error || null;
export const selectCloudSaveStatus = (state) =>
  state.personalTrees?.cloudSaveStatus || 'idle';
export const selectCloudSaveError = (state) =>
  state.personalTrees?.cloudSaveError || null;
export const selectMigrationStatus = (state) =>
  state.personalTrees?.migrationStatus || 'idle';
export const selectMigratedUids = (state) =>
  state.personalTrees?.migratedUids || [];

export default personalTreesSlice.reducer;
