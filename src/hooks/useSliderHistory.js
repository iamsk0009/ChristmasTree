import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch } from '../app/hooks';
import {
  beginHistoryTransaction,
  commitHistoryTransaction,
} from '../features/history/personalHistory';

const SLIDER_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

/**
 * Groups continuous slider interactions (pointer drag or keyboard arrows)
 * into a single Undo/Redo history step. Disabled automatically in shared mode.
 */
export function useSliderHistory(disabled = false) {
  const dispatch = useAppDispatch();
  const activeRef = useRef(false);

  const start = useCallback(() => {
    if (disabled || activeRef.current) return;
    activeRef.current = true;
    dispatch(beginHistoryTransaction());
  }, [disabled, dispatch]);

  const commit = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    dispatch(commitHistoryTransaction());
  }, [dispatch]);

  useEffect(() => {
    if (disabled) {
      activeRef.current = false;
      return undefined;
    }
    const handleGlobalUp = () => {
      if (activeRef.current) {
        commit();
      }
    };
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
      if (activeRef.current) {
        activeRef.current = false;
        dispatch(commitHistoryTransaction());
      }
    };
  }, [disabled, commit, dispatch]);

  return {
    onPointerDown: start,
    onPointerUp: commit,
    onPointerCancel: commit,
    onBlur: commit,
    onKeyDown: (e) => {
      if (SLIDER_KEYS.has(e.key)) {
        start();
      }
    },
    onKeyUp: (e) => {
      if (SLIDER_KEYS.has(e.key)) {
        commit();
      }
    },
  };
}
