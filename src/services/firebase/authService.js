import {
  browserLocalPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  inMemoryPersistence,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { firebaseAuth, isFirebaseConfigured } from './firebase';
import { trackEvent } from '../analytics';

const GOOGLE_REDIRECT_STORAGE_KEY = 'ct_google_redirect_to';
const GOOGLE_REDIRECT_PENDING_KEY = 'ct_google_redirect_pending';

let persistencePromise = null;
let inFlightGooglePromise = null;

function sanitizeRedirectPath(target) {
  if (typeof target !== 'string') return null;
  const trimmed = target.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}

export function saveAuthRedirectTarget(target) {
  const safe = sanitizeRedirectPath(target);
  if (!safe || safe === '/login' || safe === '/signup') return;
  try {
    sessionStorage.setItem(GOOGLE_REDIRECT_STORAGE_KEY, safe);
  } catch {
    // Ignore storage restrictions
  }
}

export function getSavedAuthRedirectTarget() {
  try {
    return sanitizeRedirectPath(sessionStorage.getItem(GOOGLE_REDIRECT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearSavedAuthRedirectTarget() {
  try {
    sessionStorage.removeItem(GOOGLE_REDIRECT_STORAGE_KEY);
    sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export async function ensureAuthPersistence() {
  if (!isFirebaseConfigured || !firebaseAuth) return;
  if (!persistencePromise) {
    persistencePromise = setPersistence(firebaseAuth, browserLocalPersistence)
      .catch(() => setPersistence(firebaseAuth, indexedDBLocalPersistence))
      .catch(() => setPersistence(firebaseAuth, inMemoryPersistence))
      .catch(() => {});
  }
  await persistencePromise;
}

if (typeof window !== 'undefined' && isFirebaseConfigured && firebaseAuth) {
  void ensureAuthPersistence();
}

function computeInitials(name, email) {
  const source = String(name || '').trim() || String(email || '').split('@')[0] || 'CT';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function serializeFirebaseUser(fbUser) {
  if (!fbUser) return null;
  const email = fbUser.email || '';
  const name = fbUser.displayName || (email ? email.split('@')[0] : 'Decorator');
  const providerId = fbUser.providerData?.[0]?.providerId || 'password';
  return {
    id: fbUser.uid,
    name,
    email,
    initials: computeInitials(name, email),
    emailVerified: Boolean(fbUser.emailVerified),
    photoURL: fbUser.photoURL || null,
    providerId,
    isPreviewSession: false,
  };
}

export function mapFirebaseAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 8 characters with letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/expired-action-code':
      return 'This password reset link has expired. Please request a new one.';
    case 'auth/invalid-action-code':
      return 'This password reset link is invalid or has already been used.';
    case 'auth/requires-recent-login':
      return 'Please sign in again to complete this action.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before completing.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Redirecting to Google sign-in...';
    case 'auth/redirect-operation-pending':
      return 'A Google sign-in redirect is already in progress. Please wait or refresh the page.';
    case 'auth/web-storage-unsupported':
      return 'Your browser has web storage or cookies disabled. Please enable cookies/storage for this site and try again.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled for this Firebase project.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method (such as Email & Password). Please sign in using your existing method.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google Sign-In in Firebase Console yet.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}

function assertAuthReady() {
  if (!isFirebaseConfigured || !firebaseAuth) {
    throw new Error('Firebase Authentication is not configured in this environment.');
  }
}

export async function registerWithEmail({ name, email, password }) {
  assertAuthReady();
  try {
    const credential = await createUserWithEmailAndPassword(
      firebaseAuth,
      email.trim(),
      password
    );
    const trimmedName = String(name || '').trim();
    if (trimmedName) {
      await updateProfile(credential.user, { displayName: trimmedName });
    }
    await sendEmailVerification(credential.user);
    trackEvent('sign_up', { method: 'email' });
    return {
      user: serializeFirebaseUser(credential.user),
      emailVerified: Boolean(credential.user.emailVerified),
    };
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error));
  }
}

export async function loginWithEmail({ email, password }) {
  assertAuthReady();
  try {
    const credential = await signInWithEmailAndPassword(
      firebaseAuth,
      email.trim(),
      password
    );
    await reload(credential.user);
    trackEvent('login', { method: 'email' });
    return {
      user: serializeFirebaseUser(credential.user),
      emailVerified: Boolean(credential.user.emailVerified),
    };
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error));
  }
}

export async function logoutUser() {
  if (!firebaseAuth) return;
  try {
    await firebaseSignOut(firebaseAuth);
    trackEvent('logout');
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error));
  }
}

export async function sendVerificationEmail() {
  assertAuthReady();
  const current = firebaseAuth.currentUser;
  if (!current) {
    throw new Error('Please sign in first to resend the verification email.');
  }
  try {
    await sendEmailVerification(current);
    return true;
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error));
  }
}

export async function refreshCurrentUser() {
  assertAuthReady();
  const current = firebaseAuth.currentUser;
  if (!current) return null;
  try {
    await reload(current);
    return serializeFirebaseUser(firebaseAuth.currentUser);
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error));
  }
}

export async function sendPasswordReset(email) {
  assertAuthReady();
  try {
    await sendPasswordResetEmail(firebaseAuth, email.trim());
    return { ok: true };
  } catch (error) {
    // Do not reveal whether an email address exists in Firebase Auth
    if (error?.code === 'auth/user-not-found') {
      return { ok: true };
    }
    throw new Error(mapFirebaseAuthError(error));
  }
}

export async function verifyPasswordResetCodeToken(oobCode) {
  assertAuthReady();
  try {
    return await verifyPasswordResetCode(firebaseAuth, oobCode);
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error));
  }
}

export async function confirmPasswordResetWithCode({ oobCode, newPassword }) {
  assertAuthReady();
  try {
    await confirmPasswordReset(firebaseAuth, oobCode, newPassword);
    return true;
  } catch (error) {
    throw new Error(mapFirebaseAuthError(error));
  }
}

function createGoogleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

function logDevAuthError(context, error) {
  if (import.meta.env.DEV) {
    console.error(`[Auth] ${context}:`, error?.code || error?.message || 'unknown-error');
  }
}

export async function signInWithGoogle(redirectTo = '/my-trees') {
  assertAuthReady();
  if (inFlightGooglePromise) {
    return inFlightGooglePromise;
  }

  const targetPath = sanitizeRedirectPath(redirectTo) || '/my-trees';
  saveAuthRedirectTarget(targetPath);

  inFlightGooglePromise = (async () => {
    // Do not await persistence before signInWithPopup so iOS Safari preserves synchronous user-gesture activation
    void ensureAuthPersistence();
    const provider = createGoogleProvider();

    const startRedirect = async () => {
      try {
        sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, '1');
      } catch {
        // Ignore storage restriction
      }
      await signInWithRedirect(firebaseAuth, provider);
      return { user: null, emailVerified: false, redirecting: true };
    };

    try {
      // Use signInWithPopup across desktop (Chrome/Edge) and mobile (Android Chrome)
      // because cross-origin signInWithRedirect breaks under modern browser storage partitioning.
      const credential = await signInWithPopup(firebaseAuth, provider);
      clearSavedAuthRedirectTarget();
      trackEvent('login', { method: 'google' });
      return {
        user: serializeFirebaseUser(credential.user),
        emailVerified: Boolean(credential.user.emailVerified),
        redirecting: false,
      };
    } catch (error) {
      logDevAuthError('signInWithPopup failed', error);
      if (
        error?.code === 'auth/popup-blocked' ||
        error?.code === 'auth/operation-not-supported-in-this-browser'
      ) {
        try {
          return await startRedirect();
        } catch (redirectErr) {
          logDevAuthError('signInWithRedirect fallback failed', redirectErr);
          try {
            sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
          } catch {
            // Ignore
          }
          throw new Error(mapFirebaseAuthError(redirectErr));
        }
      }
      throw new Error(mapFirebaseAuthError(error));
    }
  })().finally(() => {
    inFlightGooglePromise = null;
  });

  return inFlightGooglePromise;
}

export async function resolveGoogleRedirectResult() {
  if (!isFirebaseConfigured || !firebaseAuth) {
    return { user: null, redirectTo: null, error: '' };
  }

  let wasRedirectPending = false;
  try {
    wasRedirectPending = sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY) === '1';
  } catch {
    wasRedirectPending = false;
  }
  const savedRedirectTo = getSavedAuthRedirectTarget();

  try {
    await ensureAuthPersistence();
    const result = await getRedirectResult(firebaseAuth);

    if (result?.user) {
      clearSavedAuthRedirectTarget();
      trackEvent('login', { method: 'google' });
      return {
        user: serializeFirebaseUser(result.user),
        redirectTo: savedRedirectTo || '/my-trees',
        error: '',
      };
    }

    if (firebaseAuth.currentUser) {
      if (wasRedirectPending) {
        clearSavedAuthRedirectTarget();
        trackEvent('login', { method: 'google' });
      }
      return {
        user: serializeFirebaseUser(firebaseAuth.currentUser),
        redirectTo: wasRedirectPending ? savedRedirectTo || '/my-trees' : null,
        error: '',
      };
    }

    if (wasRedirectPending) {
      try {
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
      } catch {
        // Ignore
      }
      return {
        user: null,
        redirectTo: savedRedirectTo,
        error:
          'Google sign-in redirect did not complete because your browser blocked cross-site storage. Please allow pop-ups for this site and tap Continue with Google again, or sign in with Email & Password.',
      };
    }

    return { user: null, redirectTo: null, error: '' };
  } catch (error) {
    logDevAuthError('getRedirectResult failed', error);
    try {
      sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    } catch {
      // Ignore
    }
    return {
      user: null,
      redirectTo: savedRedirectTo,
      error: mapFirebaseAuthError(error),
    };
  }
}

export function observeAuthState(callback) {
  if (!isFirebaseConfigured || !firebaseAuth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(firebaseAuth, (fbUser) => {
    callback(fbUser ? serializeFirebaseUser(fbUser) : null);
  });
}
