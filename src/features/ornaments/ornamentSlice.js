import { createSlice } from '@reduxjs/toolkit';
import {
  countDecorationType,
  getDecorationCatalogId,
  MAX_ORNAMENTS_PER_TYPE,
  ONE_TYPE_AT_A_TIME_MESSAGE,
  validatePersonalContribution,
} from '../../utils/contributionRules';

const ORNAMENT_STORAGE_KEY = 'christmastree_ornaments_v1';

const defaultLights = {
  enabled: false,
  style: 'warm-white',
  customColor: '#FFF3D6',
  useCustomColor: false,
  brightness: 1.0,
  glowIntensity: 1.35,
  density: 0.75,
};

function loadPersistedOrnaments() {
  try {
    const raw = localStorage.getItem(ORNAMENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function savePersistedOrnaments(state) {
  try {
    localStorage.setItem(
      ORNAMENT_STORAGE_KEY,
      JSON.stringify({
        items: state.items,
        lights: state.lights,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

function snapshotOf(state) {
  return {
    items: state.items.map((item) => ({ ...item })),
    lights: { ...state.lights },
    selectedOrnamentId: state.selectedOrnamentId,
  };
}

function pushHistory(state) {
  state.past = [...state.past.slice(-19), snapshotOf(state)];
  state.future = [];
}

const persisted = loadPersistedOrnaments();

const initialState = {
  items: Array.isArray(persisted?.items) ? persisted.items : [],
  selectedOrnamentId: null,
  activeCategory: 'all',
  activeCatalogId: 'classic-bauble',
  lights: {
    ...defaultLights,
    ...(persisted?.lights || {}),
  },
  lastRuleMessage: null,
  lastPlacedSeq: 0,
  past: [],
  future: [],
};

const ornamentSlice = createSlice({
  name: 'ornaments',
  initialState,
  reducers: {
    setActiveCategory(state, action) {
      state.activeCategory = action.payload;
    },
    setActiveCatalogId(state, action) {
      state.activeCatalogId = action.payload;
    },
    selectOrnament(state, action) {
      state.selectedOrnamentId = action.payload;
    },
    addOrnament(state, action) {
      const item = action.payload;
      const catalogId = getDecorationCatalogId(item);
      const validation = validatePersonalContribution({
        items: state.items,
        lights: state.lights,
        catalogId,
      });
      if (!validation.allowed) {
        state.lastRuleMessage = validation.reason;
        return;
      }
      pushHistory(state);
      state.items.push(item);
      state.selectedOrnamentId = item.id;
      state.lastRuleMessage = null;
      state.lastPlacedSeq = (state.lastPlacedSeq || 0) + 1;
      savePersistedOrnaments(state);
    },
    updateOrnament(state, action) {
      const { id, changes } = action.payload;
      const idx = state.items.findIndex((i) => i.id === id);
      if (idx === -1) return;
      pushHistory(state);
      state.items[idx] = { ...state.items[idx], ...changes };
      savePersistedOrnaments(state);
    },
    duplicateOrnament(state, action) {
      const src = state.items.find((i) => i.id === action.payload);
      if (!src) return;
      const catalogId = getDecorationCatalogId(src);
      if (catalogId && countDecorationType(state.items, catalogId) >= MAX_ORNAMENTS_PER_TYPE) {
        state.lastRuleMessage = `Maximum ${MAX_ORNAMENTS_PER_TYPE} of this item allowed per tree.`;
        return;
      }
      pushHistory(state);
      const clone = {
        ...src,
        id: `orn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        position: [
          Number((src.position[0] + 0.16).toFixed(3)),
          src.shape === 'gift'
            ? 0
            : Number((src.position[1] + 0.08).toFixed(3)),
          Number((src.position[2] + 0.12).toFixed(3)),
        ],
      };
      state.items.push(clone);
      state.selectedOrnamentId = clone.id;
      state.lastRuleMessage = null;
      savePersistedOrnaments(state);
    },
    clearOrnamentRuleMessage(state) {
      state.lastRuleMessage = null;
    },
    hydrateOrnaments(state, action) {
      const payload = action.payload || {};
      state.items = Array.isArray(payload.items) ? payload.items : [];
      state.selectedOrnamentId = null;
      state.lights = {
        ...defaultLights,
        ...(payload.lights || {}),
      };
      state.lastRuleMessage = null;
      state.past = [];
      state.future = [];
      savePersistedOrnaments(state);
    },
    removeOrnament(state, action) {
      const targetId = action.payload;
      if (!state.items.some((i) => i.id === targetId)) return;
      pushHistory(state);
      state.items = state.items.filter((i) => i.id !== targetId);
      if (state.selectedOrnamentId === targetId) {
        state.selectedOrnamentId = null;
      }
      savePersistedOrnaments(state);
    },
    clearAllOrnaments(state) {
      if (state.items.length === 0) return;
      pushHistory(state);
      state.items = [];
      state.selectedOrnamentId = null;
      savePersistedOrnaments(state);
    },
    clearAllTreeDecorations(state) {
      const hasDecorations = state.items.some(
        (i) => i.shape !== 'gift' && i.category !== 'gifts'
      );
      if (!hasDecorations) return;
      pushHistory(state);
      const selectedItem = state.items.find(
        (i) => i.id === state.selectedOrnamentId
      );
      if (
        selectedItem &&
        selectedItem.shape !== 'gift' &&
        selectedItem.category !== 'gifts'
      ) {
        state.selectedOrnamentId = null;
      }
      state.items = state.items.filter(
        (i) => i.shape === 'gift' || i.category === 'gifts'
      );
      savePersistedOrnaments(state);
    },
    clearAllGifts(state) {
      const hasGifts = state.items.some(
        (i) => i.shape === 'gift' || i.category === 'gifts'
      );
      if (!hasGifts) return;
      pushHistory(state);
      const selectedItem = state.items.find(
        (i) => i.id === state.selectedOrnamentId
      );
      if (
        selectedItem &&
        (selectedItem.shape === 'gift' || selectedItem.category === 'gifts')
      ) {
        state.selectedOrnamentId = null;
      }
      state.items = state.items.filter(
        (i) => i.shape !== 'gift' && i.category !== 'gifts'
      );
      savePersistedOrnaments(state);
    },
    resetOrnamentsAll(state) {
      pushHistory(state);
      state.items = [];
      state.selectedOrnamentId = null;
      state.lights = { ...defaultLights };
      savePersistedOrnaments(state);
    },
    setLightsConfig(state, action) {
      if (action.payload?.enabled === true && state.items.length > 0) {
        state.lastRuleMessage = ONE_TYPE_AT_A_TIME_MESSAGE;
        return;
      }
      pushHistory(state);
      state.lights = { ...state.lights, ...action.payload };
      state.lastRuleMessage = null;
      savePersistedOrnaments(state);
    },
    undoOrnaments(state) {
      if (state.past.length === 0) return;
      const prev = state.past[state.past.length - 1];
      state.future = [snapshotOf(state), ...state.future.slice(0, 19)];
      state.past = state.past.slice(0, -1);
      state.items = prev.items;
      state.lights = prev.lights;
      state.selectedOrnamentId = prev.selectedOrnamentId;
      savePersistedOrnaments(state);
    },
    redoOrnaments(state) {
      if (state.future.length === 0) return;
      const next = state.future[0];
      state.past = [...state.past.slice(-19), snapshotOf(state)];
      state.future = state.future.slice(1);
      state.items = next.items;
      state.lights = next.lights;
      state.selectedOrnamentId = next.selectedOrnamentId;
      savePersistedOrnaments(state);
    },
  },
});

export const {
  setActiveCategory,
  setActiveCatalogId,
  selectOrnament,
  addOrnament,
  updateOrnament,
  duplicateOrnament,
  removeOrnament,
  clearAllOrnaments,
  clearAllTreeDecorations,
  clearAllGifts,
  resetOrnamentsAll,
  setLightsConfig,
  undoOrnaments,
  redoOrnaments,
  clearOrnamentRuleMessage,
  hydrateOrnaments,
} = ornamentSlice.actions;

export const selectOrnamentItems = (state) => state.ornaments.items;
export const selectSelectedOrnamentId = (state) =>
  state.ornaments.selectedOrnamentId;
export const selectActiveDecorCategory = (state) =>
  state.ornaments.activeCategory;
export const selectActiveCatalogId = (state) => state.ornaments.activeCatalogId;
export const selectLightsConfig = (state) => state.ornaments.lights;
export const selectOrnamentRuleMessage = (state) =>
  state.ornaments.lastRuleMessage;
export const selectLastPlacedOrnamentSeq = (state) =>
  state.ornaments.lastPlacedSeq || 0;
export const selectCanUndoOrnaments = (state) =>
  state.ornaments.past.length > 0;
export const selectCanRedoOrnaments = (state) =>
  state.ornaments.future.length > 0;

export default ornamentSlice.reducer;
