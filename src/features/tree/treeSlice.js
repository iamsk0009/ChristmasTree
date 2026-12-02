import { createSlice } from '@reduxjs/toolkit';

const TREE_STORAGE_KEY = 'christmastree_tree_v1';

export const TREE_STYLE_PRESETS = {
  'classic-tree': {
    label: 'Classic',
    color: '#176B38',
    colorModified: false,
    trunkColor: '#4e3524',
    trunkColorModified: false,
    widthScale: 1,
    frostAmount: 0,
  },
  'snowy-tree': {
    label: 'Snowy',
    color: '#1c4d3e',
    colorModified: true,
    trunkColor: '#4a372c',
    trunkColorModified: true,
    widthScale: 1.02,
    frostAmount: 0.78,
  },
  'luxury-tree': {
    label: 'Luxury',
    color: '#0f4c29',
    colorModified: true,
    trunkColor: '#3d2817',
    trunkColorModified: true,
    widthScale: 1.06,
    frostAmount: 0.08,
  },
  'slim-tree': {
    label: 'Slim',
    color: '#1b5e5a',
    colorModified: true,
    trunkColor: '#4e3524',
    trunkColorModified: false,
    widthScale: 0.78,
    frostAmount: 0,
  },
  'traditional-tree': {
    label: 'Traditional',
    color: '#1e5631',
    colorModified: true,
    trunkColor: '#5c3a21',
    trunkColorModified: true,
    widthScale: 1.03,
    frostAmount: 0,
  },
  'modern-tree': {
    label: 'Modern',
    color: '#2d6a4f',
    colorModified: true,
    trunkColor: '#382a22',
    trunkColorModified: true,
    widthScale: 0.9,
    frostAmount: 0.12,
  },
};

const baseState = {
  type: 'classic',
  styleId: 'classic-tree',
  color: '#176B38',
  colorModified: false,
  trunkColor: '#4e3524',
  trunkColorModified: false,
  scale: 1,
  widthScale: 1,
  frostAmount: 0,
  branchDensity: 1,
  showTrunk: true,
  rotationY: 0,
  past: [],
  future: [],
};

function loadPersistedTree() {
  try {
    const raw = localStorage.getItem(TREE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function savePersistedTree(state) {
  try {
    const { past, future, ...persistable } = state;
    localStorage.setItem(TREE_STORAGE_KEY, JSON.stringify(persistable));
  } catch {
    // Ignore storage errors
  }
}

function snapshotOf(state) {
  return {
    styleId: state.styleId,
    color: state.color,
    colorModified: state.colorModified,
    trunkColor: state.trunkColor,
    trunkColorModified: state.trunkColorModified,
    scale: state.scale,
    widthScale: state.widthScale,
    frostAmount: state.frostAmount,
    showTrunk: state.showTrunk,
    rotationY: state.rotationY,
  };
}

function pushHistory(state) {
  state.past = [...state.past.slice(-19), snapshotOf(state)];
  state.future = [];
}

const persisted = loadPersistedTree();

const initialState = {
  ...baseState,
  ...(persisted || {}),
  past: [],
  future: [],
};

const treeSlice = createSlice({
  name: 'tree',
  initialState,
  reducers: {
    applyTreeStylePreset(state, action) {
      const styleId = action.payload;
      const preset = TREE_STYLE_PRESETS[styleId];
      if (!preset) return;
      pushHistory(state);
      state.styleId = styleId;
      state.color = preset.color;
      state.colorModified = preset.colorModified;
      state.trunkColor = preset.trunkColor;
      state.trunkColorModified = preset.trunkColorModified;
      state.widthScale = preset.widthScale;
      state.frostAmount = preset.frostAmount;
      savePersistedTree(state);
    },
    setTreeColor(state, action) {
      pushHistory(state);
      state.color = action.payload;
      state.colorModified = true;
      savePersistedTree(state);
    },
    resetTreeColor(state) {
      pushHistory(state);
      state.color = baseState.color;
      state.colorModified = false;
      savePersistedTree(state);
    },
    setTrunkColor(state, action) {
      pushHistory(state);
      state.trunkColor = action.payload;
      state.trunkColorModified = true;
      savePersistedTree(state);
    },
    resetTrunkColor(state) {
      pushHistory(state);
      state.trunkColor = baseState.trunkColor;
      state.trunkColorModified = false;
      savePersistedTree(state);
    },
    setTreeScale(state, action) {
      pushHistory(state);
      state.scale = action.payload;
      savePersistedTree(state);
    },
    setTreeWidthScale(state, action) {
      pushHistory(state);
      state.widthScale = action.payload;
      savePersistedTree(state);
    },
    setFrostAmount(state, action) {
      pushHistory(state);
      state.frostAmount = action.payload;
      savePersistedTree(state);
    },
    setBranchDensity(state, action) {
      state.branchDensity = action.payload;
    },
    setShowTrunk(state, action) {
      pushHistory(state);
      state.showTrunk = action.payload;
      savePersistedTree(state);
    },
    setTreeRotation(state, action) {
      pushHistory(state);
      state.rotationY = action.payload;
      savePersistedTree(state);
    },
    undoTree(state) {
      if (state.past.length === 0) return;
      const previous = state.past[state.past.length - 1];
      state.future = [snapshotOf(state), ...state.future.slice(0, 19)];
      state.past = state.past.slice(0, -1);
      Object.assign(state, previous);
      savePersistedTree(state);
    },
    redoTree(state) {
      if (state.future.length === 0) return;
      const next = state.future[0];
      state.past = [...state.past.slice(-19), snapshotOf(state)];
      state.future = state.future.slice(1);
      Object.assign(state, next);
      savePersistedTree(state);
    },
    resetTreeAll(state) {
      pushHistory(state);
      Object.assign(state, {
        ...baseState,
        past: state.past,
        future: state.future,
      });
      savePersistedTree(state);
    },
    hydrateTree(state, action) {
      const incoming = action.payload || {};
      Object.assign(state, {
        ...baseState,
        type: incoming.type || baseState.type,
        styleId: incoming.styleId || baseState.styleId,
        color: incoming.color || baseState.color,
        colorModified: Boolean(incoming.colorModified),
        trunkColor: incoming.trunkColor || baseState.trunkColor,
        trunkColorModified: Boolean(incoming.trunkColorModified),
        scale: typeof incoming.scale === 'number' ? incoming.scale : baseState.scale,
        widthScale:
          typeof incoming.widthScale === 'number'
            ? incoming.widthScale
            : baseState.widthScale,
        frostAmount:
          typeof incoming.frostAmount === 'number'
            ? incoming.frostAmount
            : baseState.frostAmount,
        branchDensity:
          typeof incoming.branchDensity === 'number'
            ? incoming.branchDensity
            : baseState.branchDensity,
        showTrunk:
          typeof incoming.showTrunk === 'boolean'
            ? incoming.showTrunk
            : baseState.showTrunk,
        rotationY:
          typeof incoming.rotationY === 'number'
            ? incoming.rotationY
            : baseState.rotationY,
        past: [],
        future: [],
      });
      savePersistedTree(state);
    },
  },
});

export const {
  applyTreeStylePreset,
  setTreeColor,
  resetTreeColor,
  setTrunkColor,
  resetTrunkColor,
  setTreeScale,
  setTreeWidthScale,
  setFrostAmount,
  setBranchDensity,
  setShowTrunk,
  setTreeRotation,
  undoTree,
  redoTree,
  resetTreeAll,
  hydrateTree,
} = treeSlice.actions;

export const selectTreeType = (state) => state.tree.type;
export const selectTreeStyleId = (state) => state.tree.styleId;
export const selectTreeColor = (state) => state.tree.color;
export const selectColorModified = (state) => state.tree.colorModified;
export const selectTrunkColor = (state) => state.tree.trunkColor;
export const selectTrunkColorModified = (state) => state.tree.trunkColorModified;
export const selectTreeScale = (state) => state.tree.scale;
export const selectTreeWidthScale = (state) => state.tree.widthScale;
export const selectFrostAmount = (state) => state.tree.frostAmount;
export const selectBranchDensity = (state) => state.tree.branchDensity;
export const selectShowTrunk = (state) => state.tree.showTrunk;
export const selectTreeRotation = (state) => state.tree.rotationY ?? 0;
export const selectCanUndoTree = (state) => state.tree.past.length > 0;
export const selectCanRedoTree = (state) => state.tree.future.length > 0;

export default treeSlice.reducer;
