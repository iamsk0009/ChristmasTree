import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAppDispatch } from './app/hooks';
import {
  setAuthError,
  setFirebaseAuthUser,
  setPendingRedirectTo,
} from './features/auth/authSlice';
import {
  observeAuthState,
  resolveGoogleRedirectResult,
} from './services/firebase/authService';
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
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const MemoriesPage = lazy(() => import('./pages/MemoriesPage'));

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

  useEffect(() => {
    let active = true;
    resolveGoogleRedirectResult().then(({ user, redirectTo, error }) => {
      if (!active) return;
      if (error) dispatch(setAuthError(error));
      if (user) {
        dispatch(setFirebaseAuthUser(user));
        if (redirectTo) dispatch(setPendingRedirectTo(redirectTo));
      }
    });

    const unsubscribe = observeAuthState((user) => {
      dispatch(setFirebaseAuthUser(user));
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [dispatch]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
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
            <Route path="/ar" element={<ARStudioPage />} />
            <Route path="/ar/:shareId" element={<ARStudioPage />} />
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
