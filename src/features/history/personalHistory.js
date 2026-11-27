import { createAction } from '@reduxjs/toolkit';

export const MAX_HISTORY = 20;

export const beginHistoryTransaction = createAction('history/beginTransaction');
export const commitHistoryTransaction = createAction('history/commitTransaction');
export const undoPersonal = createAction('history/undoPersonal');
export const redoPersonal = createAction('history/redoPersonal');

const PERSONAL_HISTORY_ACTIONS = new Set([
  // Tree
  'tree/applyTreeStylePreset',
  'tree/setTreeColor',
  'tree/resetTreeColor',
  'tree/setTrunkColor',
  'tree/resetTrunkColor',
  'tree/setTreeScale',
  'tree/setTreeWidthScale',
  'tree/setFrostAmount',
  'tree/setShowTrunk',
  'tree/setTreeRotation',
  'tree/resetTreeAll',
  // Ornaments & Gifts & Lights
  'ornaments/addOrnament',
  'ornaments/updateOrnament',
  'ornaments/duplicateOrnament',
  'ornaments/removeOrnament',
  'ornaments/clearAllOrnaments',
  'ornaments/clearAllTreeDecorations',
  'ornaments/clearAllGifts',
  'ornaments/resetOrnamentsAll',
  'ornaments/setLightsConfig',
  // Topper
  'topper/setTopperType',
  'topper/setTopperColor',
  'topper/resetTopperColor',
  'topper/setTopperScale',
  'topper/setTopperRotation',
  'topper/setTopperGlow',
  'topper/removeTopper',
  'topper/resetTopperAll',
  // Environment
  'environment/setEnvironmentPreset',
]);

function extractPersonalSnapshot(state) {
  if (!state) return null;
  const { tree, ornaments, topper, environment } = state;
  return {
    tree: {
      type: tree.type,
      styleId: tree.styleId,
      color: tree.color,
      colorModified: tree.colorModified,
      trunkColor: tree.trunkColor,
      trunkColorModified: tree.trunkColorModified,
      scale: tree.scale,
      widthScale: tree.widthScale,
      frostAmount: tree.frostAmount,
      branchDensity: tree.branchDensity,
      showTrunk: tree.showTrunk,
      rotationY: tree.rotationY ?? 0,
    },
    ornaments: {
      items: (ornaments.items || []).map((item) => ({
        ...item,
        position: Array.isArray(item.position) ? [...item.position] : item.position,
        rotation: Array.isArray(item.rotation) ? [...item.rotation] : item.rotation,
      })),
      lights: { ...ornaments.lights },
      selectedOrnamentId: ornaments.selectedOrnamentId || null,
    },
    topper: {
      type: topper.type,
      color: topper.color,
      colorModified: topper.colorModified,
      scale: topper.scale,
      rotationY: topper.rotationY,
      glowIntensity: topper.glowIntensity,
    },
    environment: {
      preset: environment.preset,
      snowfallEnabled: environment.snowfallEnabled,
    },
  };
}

function snapshotsEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

function persistRestoredPersonalSlices(snapshot) {
  try {
    localStorage.setItem('christmastree_tree_v1', JSON.stringify(snapshot.tree));
    localStorage.setItem(
      'christmastree_ornaments_v1',
      JSON.stringify({
        items: snapshot.ornaments.items,
        lights: snapshot.ornaments.lights,
      })
    );
    localStorage.setItem('christmastree_topper_v1', JSON.stringify(snapshot.topper));
    localStorage.setItem(
      'christmastree_env_v1',
      JSON.stringify({ preset: snapshot.environment.preset })
    );
  } catch {
    // Ignore storage errors
  }
}

function applySnapshotToState(state, snapshot) {
  const restoredItems = snapshot.ornaments.items.map((item) => ({
    ...item,
    position: Array.isArray(item.position) ? [...item.position] : item.position,
    rotation: Array.isArray(item.rotation) ? [...item.rotation] : item.rotation,
  }));

  const candidateSelectedId = snapshot.ornaments.selectedOrnamentId;
  const validSelectedId =
    candidateSelectedId && restoredItems.some((i) => i.id === candidateSelectedId)
      ? candidateSelectedId
      : null;

  persistRestoredPersonalSlices(snapshot);

  return {
    ...state,
    tree: {
      ...state.tree,
      ...snapshot.tree,
    },
    ornaments: {
      ...state.ornaments,
      items: restoredItems,
      lights: { ...snapshot.ornaments.lights },
      selectedOrnamentId: validSelectedId,
    },
    topper: {
      ...state.topper,
      ...snapshot.topper,
    },
    environment: {
      ...state.environment,
      ...snapshot.environment,
    },
  };
}

const initialHistory = {
  past: [],
  future: [],
  transactionStart: null,
};

export function withPersonalHistory(appReducer) {
  return (state, action) => {
    const currentHistory = state?.history || initialHistory;

    if (action.type === beginHistoryTransaction.type) {
      if (!state || currentHistory.transactionStart) return state;
      return {
        ...state,
        history: {
          ...currentHistory,
          transactionStart: extractPersonalSnapshot(state),
        },
      };
    }

    if (action.type === commitHistoryTransaction.type) {
      if (!state || !currentHistory.transactionStart) return state;
      const startSnap = currentHistory.transactionStart;
      const currentSnap = extractPersonalSnapshot(state);
      const changed = !snapshotsEqual(startSnap, currentSnap);

      return {
        ...state,
        history: {
          past: changed
            ? [...currentHistory.past.slice(-(MAX_HISTORY - 1)), startSnap]
            : currentHistory.past,
          future: changed ? [] : currentHistory.future,
          transactionStart: null,
        },
      };
    }

    if (action.type === undoPersonal.type) {
      if (!state) return state;
      let workingHistory = currentHistory;

      // Flush any open transaction before undoing
      if (workingHistory.transactionStart) {
        const currentSnap = extractPersonalSnapshot(state);
        if (!snapshotsEqual(workingHistory.transactionStart, currentSnap)) {
          workingHistory = {
            past: [
              ...workingHistory.past.slice(-(MAX_HISTORY - 1)),
              workingHistory.transactionStart,
            ],
            future: [],
            transactionStart: null,
          };
        } else {
          workingHistory = { ...workingHistory, transactionStart: null };
        }
      }

      if (workingHistory.past.length === 0) {
        return { ...state, history: workingHistory };
      }

      const previous = workingHistory.past[workingHistory.past.length - 1];
      const currentSnap = extractPersonalSnapshot(state);
      const nextState = applySnapshotToState(state, previous);

      return {
        ...nextState,
        history: {
          past: workingHistory.past.slice(0, -1),
          future: [currentSnap, ...workingHistory.future.slice(0, MAX_HISTORY - 1)],
          transactionStart: null,
        },
      };
    }

    if (action.type === redoPersonal.type) {
      if (!state || currentHistory.future.length === 0) return state;
      const nextSnap = currentHistory.future[0];
      const currentSnap = extractPersonalSnapshot(state);
      const nextState = applySnapshotToState(state, nextSnap);

      return {
        ...nextState,
        history: {
          past: [...currentHistory.past.slice(-(MAX_HISTORY - 1)), currentSnap],
          future: currentHistory.future.slice(1),
          transactionStart: null,
        },
      };
    }

    // Standard Redux action
    const { history: _ignored, ...sliceState } = state || {};
    const nextSliceState = appReducer(state ? sliceState : undefined, action);

    if (!state) {
      return {
        ...nextSliceState,
        history: initialHistory,
      };
    }

    // If inside an active slider/batch transaction, update state smoothly without pushing snapshots
    if (currentHistory.transactionStart) {
      return {
        ...nextSliceState,
        history: currentHistory,
      };
    }

    if (!PERSONAL_HISTORY_ACTIONS.has(action.type)) {
      return {
        ...nextSliceState,
        history: currentHistory,
      };
    }

    const beforeSnap = extractPersonalSnapshot(state);
    const afterSnap = extractPersonalSnapshot(nextSliceState);
    if (snapshotsEqual(beforeSnap, afterSnap)) {
      return {
        ...nextSliceState,
        history: currentHistory,
      };
    }

    return {
      ...nextSliceState,
      history: {
        past: [...currentHistory.past.slice(-(MAX_HISTORY - 1)), beforeSnap],
        future: [],
        transactionStart: null,
      },
    };
  };
}

export const selectCanUndoPersonal = (state) =>
  (state.history?.past?.length || 0) > 0;
export const selectCanRedoPersonal = (state) =>
  (state.history?.future?.length || 0) > 0;
