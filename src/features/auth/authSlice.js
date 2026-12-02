import { createSlice } from '@reduxjs/toolkit';
import { isFirebaseConfigured } from '../../services/firebase/firebase';

/**
 * Redux Authentication & Account Preferences State.
 *
 * - Syncs with Firebase Authentication via onAuthStateChanged.
 * - Unverified Firebase accounts are held in 'unverified' status and are NOT
 *   granted access to protected routes.
 * - Never stores passwords in Redux or localStorage.
 */

function computeInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const initialState = {
  status: 'guest', // 'guest' | 'unverified' | 'authenticated' | 'preview_authenticated'
  authLoading: Boolean(isFirebaseConfigured),
  emailVerified: false,
  authError: '',
  pendingRedirectTo: null,
  user: null,
  preferences: {
    emailNotifications: true,
    wishUnlockAlerts: true,
    inviteAlerts: true,
    defaultTreeVisibility: 'private',
    showProfileInExplore: true,
    reducedEffects: false,
  },
  notifications: [],
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthLoading(state, action) {
      state.authLoading = Boolean(action.payload);
    },
    setAuthError(state, action) {
      state.authError = action.payload || '';
    },
    setPendingRedirectTo(state, action) {
      state.pendingRedirectTo = action.payload || null;
    },
    setFirebaseAuthUser(state, action) {
      const fbUser = action.payload;
      state.authLoading = false;
      if (!fbUser) {
        // Preserve explicit local preview session only if not using Firebase
        if (state.status === 'preview_authenticated' && !isFirebaseConfigured) {
          return;
        }
        state.status = 'guest';
        state.emailVerified = false;
        state.user = null;
        return;
      }

      const verified = Boolean(fbUser.emailVerified);
      state.emailVerified = verified;
      state.status = verified ? 'authenticated' : 'unverified';
      state.user = {
        id: fbUser.id,
        name: fbUser.name || 'Decorator',
        email: fbUser.email || '',
        initials: fbUser.initials || computeInitials(fbUser.name),
        bio: state.user?.bio || 'Holiday tree decorator & shared-group creator.',
        avatarColor: state.user?.avatarColor || '#D6AD43',
        photoURL: fbUser.photoURL || null,
        providerId: fbUser.providerId || 'password',
        emailVerified: verified,
        isPreviewSession: false,
      };
    },
    enterPreviewSession(state, action) {
      const payload = action.payload || {};
      const name = String(payload.name || '').trim() || 'You';
      const email = String(payload.email || '').trim() || 'you@christmastree.app';
      const id = payload.id || 'user-local';
      state.status = 'preview_authenticated';
      state.authLoading = false;
      state.emailVerified = true;
      state.user = {
        id,
        name,
        email,
        initials: computeInitials(name),
        bio: payload.bio || 'Holiday tree decorator & shared-group creator.',
        avatarColor: payload.avatarColor || '#D6AD43',
        emailVerified: true,
        isPreviewSession: true,
      };
    },
    signOut(state) {
      state.status = 'guest';
      state.authLoading = false;
      state.emailVerified = false;
      state.user = null;
    },
    updateProfile(state, action) {
      if (!state.user) return;
      const { name, bio, avatarColor } = action.payload || {};
      if (typeof name === 'string' && name.trim()) {
        state.user.name = name.trim().slice(0, 50);
        state.user.initials = computeInitials(state.user.name);
      }
      if (typeof bio === 'string') {
        state.user.bio = bio.trim().slice(0, 180);
      }
      if (typeof avatarColor === 'string' && avatarColor) {
        state.user.avatarColor = avatarColor;
      }
    },
    updatePreferences(state, action) {
      state.preferences = {
        ...state.preferences,
        ...(action.payload || {}),
      };
    },
    markNotificationRead(state, action) {
      const targetId = action.payload;
      const found = state.notifications.find((n) => n.id === targetId);
      if (found) found.read = true;
    },
    markAllNotificationsRead(state) {
      state.notifications.forEach((n) => {
        n.read = true;
      });
    },
    clearNotifications(state) {
      state.notifications = [];
    },
  },
});

export const {
  setAuthLoading,
  setAuthError,
  setPendingRedirectTo,
  setFirebaseAuthUser,
  enterPreviewSession,
  signOut,
  updateProfile,
  updatePreferences,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotifications,
} = authSlice.actions;

export const selectAuthStatus = (state) => state.auth?.status || 'guest';
export const selectAuthLoading = (state) => Boolean(state.auth?.authLoading);
export const selectAuthError = (state) => state.auth?.authError || '';
export const selectPendingRedirectTo = (state) => state.auth?.pendingRedirectTo || null;
export const selectEmailVerified = (state) => Boolean(state.auth?.emailVerified);
export const selectCurrentUser = (state) => state.auth?.user || null;
export const selectIsAuthenticated = (state) =>
  (state.auth?.status === 'authenticated' &&
    Boolean(state.auth?.emailVerified) &&
    Boolean(state.auth?.user?.id)) ||
  (state.auth?.status === 'preview_authenticated' && Boolean(state.auth?.user?.id));
export const selectIsGuest = (state) => !selectIsAuthenticated(state);
export const selectUserPreferences = (state) =>
  state.auth?.preferences || initialState.preferences;
export const selectNotifications = (state) => state.auth?.notifications || [];
export const selectUnreadNotificationCount = (state) =>
  (state.auth?.notifications || []).filter((n) => !n.read).length;

export default authSlice.reducer;
