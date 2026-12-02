import { Navigate, useLocation } from 'react-router-dom';
import { useAppSelector } from '../../app/hooks';
import {
  selectAuthLoading,
  selectAuthStatus,
  selectIsAuthenticated,
} from '../../features/auth/authSlice';

/**
 * Guards routes that require a verified authenticated user.
 * Waits for Firebase's initial onAuthStateChanged resolution before redirecting,
 * blocks unverified accounts, and preserves the intended destination.
 */
export default function ProtectedRoute({ children }) {
  const authLoading = useAppSelector(selectAuthLoading);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const authStatus = useAppSelector(selectAuthStatus);
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#061812] text-[#F7F3E9]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D6AD43]/25 border-t-[#D6AD43]" />
          <span className="text-xs tracking-wide text-[#F5D78E]/80">
            Checking session...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirectTo = `${location.pathname}${location.search}${location.hash}`;
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: redirectTo,
          authRequired: true,
          unverified: authStatus === 'unverified',
        }}
      />
    );
  }

  return children;
}
