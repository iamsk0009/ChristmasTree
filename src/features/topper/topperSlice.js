import { createSlice } from '@reduxjs/toolkit';
import { TOPPER_OPTIONS } from '../../data/decorationCatalog';

const TOPPER_STORAGE_KEY = 'christmastree_topper_v1';

function getDefaultTopperColor(type) {
  const found = TOPPER_OPTIONS.find((opt) => opt.id === type);
  return found ? found.defaultColor : '#FACC15';
}

function loadPersistedTopper() {
  try {
    const raw = localStorage.getItem(TOPPER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function savePersistedTopper(state) {
  try {
    localStorage.setItem(
      TOPPER_STORAGE_KEY,
      JSON.stringify({
        type: state.type,
        color: state.color,
        colorModified: state.colorModified,
        scale: state.scale,
        rotationY: state.rotationY,
        glowIntensity: state.glowIntensity,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

const persisted = loadPersistedTopper();

const initialState = {
  type: persisted?.type || 'none',
  color: persisted?.color || '#FACC15',
  colorModified: Boolean(persisted?.colorModified),
  scale: typeof persisted?.scale === 'number' ? persisted.scale : 1,
  rotationY: typeof persisted?.rotationY === 'number' ? persisted.rotationY : 0,
  glowIntensity:
    typeof persisted?.glowIntensity === 'number' ? persisted.glowIntensity : 1.2,
};

const topperSlice = createSlice({
  name: 'topper',
  initialState,
  reducers: {
    setTopperType(state, action) {
      state.type = action.payload;
      state.colorModified = false;
      state.rotationY = 0;
      state.color = getDefaultTopperColor(action.payload);
      savePersistedTopper(state);
    },
    setTopperColor(state, action) {
      state.color = action.payload;
      state.colorModified = true;
      savePersistedTopper(state);
    },
    resetTopperColor(state) {
      state.colorModified = false;
      state.color = getDefaultTopperColor(state.type);
      savePersistedTopper(state);
    },
    setTopperScale(state, action) {
      state.scale = action.payload;
      savePersistedTopper(state);
    },
    setTopperRotation(state, action) {
      state.rotationY = action.payload;
      savePersistedTopper(state);
    },
    setTopperGlow(state, action) {
      state.glowIntensity = action.payload;
      savePersistedTopper(state);
    },
    removeTopper(state) {
      state.type = 'none';
      savePersistedTopper(state);
    },
    resetTopperAll(state) {
      state.type = 'none';
      state.color = '#FACC15';
      state.colorModified = false;
      state.scale = 1;
      state.rotationY = 0;
      state.glowIntensity = 1.2;
      savePersistedTopper(state);
    },
    hydrateTopper(state, action) {
      const incoming = action.payload || {};
      state.type = incoming.type || 'none';
      state.color = incoming.color || '#FACC15';
      state.colorModified = Boolean(incoming.colorModified);
      state.scale = typeof incoming.scale === 'number' ? incoming.scale : 1;
      state.rotationY =
        typeof incoming.rotationY === 'number' ? incoming.rotationY : 0;
      state.glowIntensity =
        typeof incoming.glowIntensity === 'number' ? incoming.glowIntensity : 1.2;
      savePersistedTopper(state);
    },
  },
});

export const {
  setTopperType,
  setTopperColor,
  resetTopperColor,
  setTopperScale,
  setTopperRotation,
  setTopperGlow,
  removeTopper,
  resetTopperAll,
  hydrateTopper,
} = topperSlice.actions;

export const selectTopperState = (state) => state.topper;

export default topperSlice.reducer;
