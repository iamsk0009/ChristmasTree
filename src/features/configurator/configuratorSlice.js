import { createSlice } from '@reduxjs/toolkit';
import { THEME_OPTIONS, TREE_OPTIONS } from '../../data/selectionCatalog';

const STORAGE_KEY = 'christmastree_selection_v1';

const defaultTree = TREE_OPTIONS[0];
const defaultTheme = THEME_OPTIONS[0];

function loadPersistedSelection() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function savePersistedSelection(state) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        selectedTreeId: state.selectedTreeId,
        selectedTreeName: state.selectedTreeName,
        selectedTreePreview: state.selectedTreePreview,
        selectedThemeId: state.selectedThemeId,
        selectedThemeName: state.selectedThemeName,
        selectedThemeColors: state.selectedThemeColors,
      })
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

const persisted = loadPersistedSelection();

const initialState = {
  activeSection: 'tree',
  activeStep: 1,
  selectedTreeId: persisted?.selectedTreeId || defaultTree.id,
  selectedTreeName: persisted?.selectedTreeName || defaultTree.name,
  selectedTreePreview: persisted?.selectedTreePreview || defaultTree.previewImage,
  selectedThemeId:
    THEME_OPTIONS.some((t) => t.id === persisted?.selectedThemeId)
      ? persisted.selectedThemeId
      : defaultTheme.id,
  selectedThemeName:
    THEME_OPTIONS.some((t) => t.id === persisted?.selectedThemeId)
      ? persisted.selectedThemeName
      : defaultTheme.name,
  selectedThemeColors: persisted?.selectedThemeColors || defaultTheme.colors,
};

const configuratorSlice = createSlice({
  name: 'configurator',
  initialState,
  reducers: {
    setActiveSection(state, action) {
      state.activeSection = action.payload;
    },
    setActiveStep(state, action) {
      state.activeStep = Math.max(1, Math.min(5, action.payload));
    },
    selectTreePreset(state, action) {
      const { id, name, preview } = action.payload;
      state.selectedTreeId = id;
      state.selectedTreeName = name;
      state.selectedTreePreview = preview;
      savePersistedSelection(state);
    },
    selectThemePreset(state, action) {
      const { id, name, colors } = action.payload;
      state.selectedThemeId = id;
      state.selectedThemeName = name;
      state.selectedThemeColors = colors;
      savePersistedSelection(state);
    },
  },
});

export const {
  setActiveSection,
  setActiveStep,
  selectTreePreset,
  selectThemePreset,
} = configuratorSlice.actions;

export const selectActiveSection = (state) => state.configurator.activeSection;
export const selectActiveStep = (state) => state.configurator.activeStep;
export const selectSelectedTreeId = (state) => state.configurator.selectedTreeId;
export const selectSelectedTreeName = (state) =>
  state.configurator.selectedTreeName;
export const selectSelectedTreePreview = (state) =>
  state.configurator.selectedTreePreview;
export const selectSelectedThemeId = (state) =>
  state.configurator.selectedThemeId;
export const selectSelectedThemeName = (state) =>
  state.configurator.selectedThemeName;
export const selectSelectedThemeColors = (state) =>
  state.configurator.selectedThemeColors;

export default configuratorSlice.reducer;
