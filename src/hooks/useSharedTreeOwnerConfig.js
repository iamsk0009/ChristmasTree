import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import { selectCurrentUser, selectIsAuthenticated } from '../features/auth/authSlice';
import {
  updateCloudSharedTreeConfig,
  updateSharedTreeConfig,
} from '../features/savedTrees/savedTreesSlice';
import { isFirebaseConfigured } from '../services/firebase/firebase';
import { SIMULATED_CURRENT_USER } from '../data/mockSharedTreesData';
import {
  canUpdateSharedTreeConfiguration,
  mergeSharedTreeConfiguration,
  resolveSharedTreeOwnerContext,
} from '../utils/sharedTreeConfig';

/**
 * Shared hook for owner-only shared-tree configuration updates.
 * Uses Firebase Auth UID and routes to Firestore when authenticated in Firebase mode,
 * with optional debouncing for continuous slider drags.
 */
export function useSharedTreeOwnerConfig(sharedTree) {
  const dispatch = useAppDispatch();
  const authUser = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUserId =
    authUser?.id || (!isFirebaseConfigured ? SIMULATED_CURRENT_USER.id : null);

  const { isSharedMode, isOwner, treeConfiguration } =
    resolveSharedTreeOwnerContext(sharedTree, currentUserId);
  const useCloudShared = Boolean(
    isFirebaseConfigured &&
      isAuthenticated &&
      authUser?.id &&
      !authUser?.isPreviewSession
  );
  const timerRef = useRef(null);
  const pendingRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const updateSharedConfig = useCallback(
    (payload, { debounceMs = 0 } = {}) => {
      if (!canUpdateSharedTreeConfiguration(sharedTree, currentUserId)) return;

      const pendingPayload = pendingRef.current;
      const normalizedPayload = {
        ...(pendingPayload || {}),
        ...payload,
        ...(payload?.treeConfiguration
          ? {
              treeConfiguration: mergeSharedTreeConfiguration(
                sharedTree,
                payload.treeConfiguration,
                pendingPayload?.treeConfiguration
              ),
            }
          : pendingPayload?.treeConfiguration
            ? { treeConfiguration: pendingPayload.treeConfiguration }
            : {}),
      };

      if (!useCloudShared) {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = null;
        pendingRef.current = null;
        dispatch(
          updateSharedTreeConfig({
            sharedTreeId: sharedTree.id,
            actorId: currentUserId,
            ...normalizedPayload,
          })
        );
        return;
      }

      if (debounceMs <= 0) {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = null;
        pendingRef.current = null;
        dispatch(
          updateCloudSharedTreeConfig({
            sharedTreeId: sharedTree.id,
            actorId: currentUserId,
            ...normalizedPayload,
          })
        );
        return;
      }

      pendingRef.current = normalizedPayload;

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
    [sharedTree, currentUserId, useCloudShared, dispatch]
  );

  return {
    isSharedMode,
    isOwner,
    treeConfiguration,
    currentUserId,
    useCloudShared,
    updateSharedConfig,
  };
}
