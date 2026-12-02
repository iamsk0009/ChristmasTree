import { createSlice } from '@reduxjs/toolkit';

const ENV_STORAGE_KEY = 'christmastree_env_v1';

function loadPersistedEnv() {
  try {
    const raw = localStorage.getItem(ENV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

const persisted = loadPersistedEnv();

const initialState = {
  preset: persisted?.preset || 'classic-red',
  snowfallEnabled: false,
};

const environmentSlice = createSlice({
  name: 'environment',
  initialState,
  reducers: {
    setEnvironmentPreset(state, action) {
      state.preset = action.payload;
      try {
        localStorage.setItem(
          ENV_STORAGE_KEY,
          JSON.stringify({ preset: state.preset })
        );
      } catch {
        // Ignore storage errors
      }
    },
    hydrateEnvironment(state, action) {
      const incoming = action.payload || {};
      state.preset = incoming.preset || 'classic-red';
      state.snowfallEnabled = Boolean(incoming.snowfallEnabled);
      try {
        localStorage.setItem(
          ENV_STORAGE_KEY,
          JSON.stringify({ preset: state.preset })
        );
      } catch {
        // Ignore storage errors
      }
    },
  },
});

export const { setEnvironmentPreset, hydrateEnvironment } =
  environmentSlice.actions;
export const selectEnvironmentPreset = (state) => state.environment.preset;
export default environmentSlice.reducer;
