import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectCurrentUser, selectIsAuthenticated } from '../features/auth/authSlice';
import {
  updateCloudSharedTreeConfig,
  updateSharedTreeConfig,
} from '../features/savedTrees/savedTreesSlice';
import { isFirebaseConfigured } from '../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';

/**
 * Shared hook for owner-only shared-tree configuration updates.
 * Uses Firebase Auth UID and routes to Firestore when authenticated in Firebase mode,
 * with optional debouncing for continuous slider drags.
 */
export function useSharedTreeOwnerConfig(sharedTree) {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);

  const isSharedMode = Boolean(sharedTree);
  const useCloudShared = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      authUser?.id &&
      !authUser?.isPreviewSession
  );
  const currentUserId =
    authUser?.id || (!isFirebaseConfigured ? SIMULATED_CURRENT_USER.id : null);
  const isOwner = Boolean(!isSharedMode || (currentUserId && sharedTree?.ownerId === currentUserId));

  const timerRef = useRef(null);
  const pendingRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const updateSharedConfig = useCallback(
    (payload, { debounceMs = 0 } = {}) => {
      if (!sharedTree || !isOwner || !currentUserId) return;

      if (!useCloudShared) {
        dispatch(
          updateSharedTreeConfig({
            sharedTreeId: sharedTree.id,
            actorId: currentUserId,
            ...payload,
          })
        );
        return;
      }

      if (debounceMs <= 0) {
        dispatch(
          updateCloudSharedTreeConfig({
            sharedTreeId: sharedTree.id,
            actorId: currentUserId,
            ...payload,
          })
        );
        return;
      }

      pendingRef.current = {
        ...(pendingRef.current || {}),
        ...payload,
        treeConfiguration: payload.treeConfiguration
          ? {
              ...(pendingRef.current?.treeConfiguration || {}),
              ...payload.treeConfiguration,
            }
          : pendingRef.current?.treeConfiguration,
        topper: payload.topper
          ? { ...(pendingRef.current?.topper || {}), ...payload.topper }
          : pendingRef.current?.topper,
        lighting: payload.lighting
          ? { ...(pendingRef.current?.lighting || {}), ...payload.lighting }
          : pendingRef.current?.lighting,
      };

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const merged = pendingRef.current;
        pendingRef.current = null;
        if (!merged) return;
        dispatch(
          updateCloudSharedTreeConfig({
            sharedTreeId: sharedTree.id,
            actorId: currentUserId,
            ...merged,
          })
        );
      }, debounceMs);
    },
    [sharedTree, isOwner, currentUserId, useCloudShared, dispatch]
  );

  return {
    isSharedMode,
    isOwner,
    currentUserId,
    useCloudShared,
    updateSharedConfig,
  };
}
