import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from './app/hooks';
import {
  selectCurrentUser,
  selectIsAuthenticated,
  setAuthError,
  setFirebaseAuthUser,
  setPendingRedirectTo,
} from './features/auth/authSlice';
import {
  observeAuthState,
  resolveGoogleRedirectResult,
} from './services/firebase/authService';
import { isFirebaseConfigured } from './services/firebase/firebase';
import { subscribeToUserSharedTrees } from './services/firebase/treeService';
import {
  getUserInvitations,
  subscribeToUserInvitations,
} from './services/firebase/invitationService';
import {
  clearCloudSharedState,
  mergeCloudInvitations,
  setCloudSharedTrees,
} from './features/savedTrees/savedTreesSlice';
import { clearCloudWishes } from './features/wishes/wishesSlice';
import { clearInMemoryPreviewCache } from './services/sharePreviewService';
import { initAnalytics, trackPageView } from './services/analytics';
import ErrorBoundary from './components/ui/ErrorBoundary';
import ProtectedRoute from './components/auth/ProtectedRoute';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const SelectTreePage = lazy(() => import('./pages/SelectTreePage'));
const CreatorPage = lazy(() => import('./pages/CreatorPage'));
const MySharedTreesPage = lazy(() => import('./pages/MySharedTreesPage'));
const JoinSharedTreePage = lazy(() => import('./pages/JoinSharedTreePage'));
const SharedTreePage = lazy(() => import('./pages/SharedTreePage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const ARStudioPage = lazy(() =>
  import('./features/ar-studio/components/ARStudioPage')
);
const ARHostedUsdzTestPage = lazy(() =>
  import('./features/ar-studio/components/ARHostedUsdzTestPage')
);
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const MemoriesPage = lazy(() => import('./pages/MemoriesPage'));
const HelpPage = lazy(() => import('./pages/HelpPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));

function AnalyticsRouteTracker() {
  const location = useLocation();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  return null;
}

function RouteFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#061812] text-[#F7F3E9]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D6AD43]/25 border-t-[#D6AD43]" />
        <span className="text-xs tracking-wide text-[#F5D78E]/80">
          Loading Christmas Studio...
        </span>
      </div>
    </div>
  );
}

export default function App() {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    resolveGoogleRedirectResult().then(({ user, redirectTo, error }) => {
      if (!active) return;
      if (error) dispatch(setAuthError(error));
      if (redirectTo) dispatch(setPendingRedirectTo(redirectTo));
      if (user) {
        dispatch(setFirebaseAuthUser(user));
      }

      unsubscribe = observeAuthState((observedUser) => {
        if (!active) return;
        dispatch(setFirebaseAuthUser(observedUser));
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [dispatch]);

  useEffect(() => {
    clearInMemoryPreviewCache();
    if (!isFirebaseConfigured) return undefined;
    if (!isAuthenticated || !currentUser?.id || currentUser.isPreviewSession || currentUser.isPreview) {
      dispatch(clearCloudSharedState());
      dispatch(clearCloudWishes());
      return undefined;
    }

    const unsubTrees = subscribeToUserSharedTrees(
      currentUser.id,
      (trees) => {
        dispatch(setCloudSharedTrees(trees));
      },
      () => {
        // Keep current state on transient listener error
      }
    );

    const unsubInvites = subscribeToUserInvitations(
      currentUser.email,
      (invites) => {
        dispatch(mergeCloudInvitations(invites));
      },
      () => {
        // Ignore transient invitation listener error
      }
    );

    getUserInvitations(currentUser.id, currentUser.email, { includeReceived: false })
      .then((invites) => {
        dispatch(mergeCloudInvitations(invites));
      })
      .catch(() => {
        // Ignore initial sent invitation fetch errors
      });

    return () => {
      unsubTrees();
      unsubInvites();
    };
  }, [dispatch, isAuthenticated, currentUser?.id, currentUser?.email, currentUser?.isPreview]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AnalyticsRouteTracker />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/select-tree"
              element={
                <ProtectedRoute>
                  <SelectTreePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/create"
              element={
                <ProtectedRoute>
                  <CreatorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-trees"
              element={
                <ProtectedRoute>
                  <MySharedTreesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/join/:shareId"
              element={
                <ProtectedRoute>
                  <JoinSharedTreePage />
                </ProtectedRoute>
              }
            />
            <Route path="/tree/:shareId" element={<SharedTreePage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/ar" element={<ARStudioPage />} />
            <Route path="/ar/:shareId" element={<ARStudioPage />} />
            <Route path="/ar-test" element={<ARHostedUsdzTestPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/memories"
              element={
                <ProtectedRoute>
                  <MemoriesPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
