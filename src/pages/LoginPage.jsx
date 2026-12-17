import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  selectAuthError,
  selectAuthLoading,
  selectAuthStatus,
  selectCurrentUser,
  selectIsAuthenticated,
  selectPendingRedirectTo,
  setAuthError as setStoreAuthError,
  setFirebaseAuthUser,
  setPendingRedirectTo,
  signOut,
} from '../features/auth/authSlice';
import {
  clearSavedAuthRedirectTarget,
  getSavedAuthRedirectTarget,
  loginWithEmail,
  logoutUser,
  refreshCurrentUser,
  saveAuthRedirectTarget,
  sendVerificationEmail,
  signInWithGoogle,
} from '../services/firebase/authService';
import AuthLayout from '../components/auth/AuthLayout';
import AuthField from '../components/auth/AuthField';
import GoogleContinueButton from '../components/auth/GoogleContinueButton';
import { validateEmail, validateLoginPassword } from '../utils/authValidation';

export default function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const authLoading = useAppSelector(selectAuthLoading);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const authStatus = useAppSelector(selectAuthStatus);
  const currentUser = useAppSelector(selectCurrentUser);
  const storeAuthError = useAppSelector(selectAuthError);
  const pendingRedirectTo = useAppSelector(selectPendingRedirectTo);

  const savedRedirect = getSavedAuthRedirectTarget();
  const redirectTarget =
    pendingRedirectTo || location.state?.from || savedRedirect || '/my-trees';
  const authRequiredNotice = Boolean(location.state?.authRequired);
  const shareAuthNotice = Boolean(location.state?.shareAuth);

  useEffect(() => {
    if (location.state?.from) {
      saveAuthRedirectTarget(location.state.from);
    }
  }, [location.state?.from]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      clearSavedAuthRedirectTarget();
      if (pendingRedirectTo) {
        dispatch(setPendingRedirectTo(null));
      }
    }
  }, [authLoading, isAuthenticated, pendingRedirectTo, dispatch]);

  const [form, setForm] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isCheckingVerify, setIsCheckingVerify] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [authError, setAuthError] = useState('');
  const [uiNotice, setUiNotice] = useState(
    shareAuthNotice && authStatus !== 'unverified'
      ? 'Sign in or create a free account to share your Christmas tree. Your decorations are saved!'
      : authRequiredNotice && authStatus !== 'unverified'
        ? 'Please sign in with a verified account to access creating, joining, and decorating trees.'
        : ''
  );

  if (!authLoading && isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const validateField = (name, value) => {
    if (name === 'email') return validateEmail(value);
    if (name === 'password') return validateLoginPassword(value);
    return '';
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue = type === 'checkbox' ? checked : value;
    setForm((prev) => ({ ...prev, [name]: nextValue }));
    if (authError) setAuthError('');
    if (uiNotice) setUiNotice('');

    if (touched[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, nextValue) }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {
      email: validateEmail(form.email),
      password: validateLoginPassword(form.password),
    };
    setTouched({ email: true, password: true });
    setErrors(nextErrors);
    setAuthError('');
    setUiNotice('');

    if (nextErrors.email || nextErrors.password) return;

    setIsSubmitting(true);
    try {
      const result = await loginWithEmail({
        email: form.email,
        password: form.password,
      });
      dispatch(setFirebaseAuthUser(result.user));
      if (result.emailVerified) {
        clearSavedAuthRedirectTarget();
        dispatch(setPendingRedirectTo(null));
        navigate(redirectTarget, { replace: true });
      } else {
        setUiNotice(
          'Your email is not verified yet. Please click the verification link in your inbox, then refresh below.'
        );
      }
    } catch (err) {
      setAuthError(err.message || 'Unable to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (isResending) return;
    setIsResending(true);
    setAuthError('');
    try {
      await sendVerificationEmail();
      setUiNotice('Verification email sent! Please check your inbox and spam folder.');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsResending(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (isCheckingVerify) return;
    setIsCheckingVerify(true);
    setAuthError('');
    try {
      const refreshed = await refreshCurrentUser();
      dispatch(setFirebaseAuthUser(refreshed));
      if (refreshed?.emailVerified) {
        clearSavedAuthRedirectTarget();
        dispatch(setPendingRedirectTo(null));
        navigate(redirectTarget, { replace: true });
      } else {
        setAuthError(
          'Email is still not verified. Please click the link in your verification email first.'
        );
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsCheckingVerify(false);
    }
  };

  const handleSwitchAccount = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local state regardless
    }
    dispatch(signOut());
    setAuthError('');
    setUiNotice('');
  };

  const handleGoogleClick = async () => {
    if (isGoogleLoading || isSubmitting) return;
    setAuthError('');
    setUiNotice('');
    dispatch(setStoreAuthError(''));
    setIsGoogleLoading(true);
    try {
      const result = await signInWithGoogle(redirectTarget);
      if (result.redirecting) return;
      dispatch(setFirebaseAuthUser(result.user));
      if (result.emailVerified) {
        clearSavedAuthRedirectTarget();
        dispatch(setPendingRedirectTo(null));
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setAuthError(err.message || 'Google sign-in failed. Please try again.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const displayedError = authError || storeAuthError;

  return (
    <AuthLayout
      title={authStatus === 'unverified' ? 'Verify Your Email' : 'Welcome Back'}
      subtitle={
        authStatus === 'unverified'
          ? 'Email verification is required before decorating or joining trees'
          : 'Sign in to continue decorating and sharing your Christmas trees'
      }
    >
      {authStatus === 'unverified' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#D6AD43]/35 bg-[#0A221B]/90 p-4 text-xs leading-relaxed text-[#E2ECE8]">
            <p className="font-semibold text-[#F5D78E]">
              Verification required for {currentUser?.email || 'your account'}
            </p>
            <p className="mt-1.5 text-[#A8BEB4]">
              We require a verified email address before you can create, join, or
              decorate trees. Open the verification link sent to your email, then
              refresh your status below.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-950/70 px-3.5 py-2.5 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              <span>{authError}</span>
            </div>
          )}

          {uiNotice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#34D399]/35 bg-[#0A2E22]/90 px-3.5 py-2.5 text-xs text-[#D1FAE5]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
              <span>{uiNotice}</span>
            </div>
          )}

          <button
            type="button"
            disabled={isCheckingVerify}
            onClick={handleRefreshVerification}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] px-4 py-3 text-sm font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105 disabled:opacity-60"
          >
            {isCheckingVerify ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>{isCheckingVerify ? 'Checking Status...' : "I've Verified — Continue"}</span>
          </button>

          <button
            type="button"
            disabled={isResending}
            onClick={handleResendVerification}
            className="w-full rounded-xl border border-[#D6AD43]/35 bg-[#081E17] px-4 py-2.5 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#0D2B22] disabled:opacity-60"
          >
            {isResending ? 'Sending Email...' : 'Resend Verification Email'}
          </button>

          <button
            type="button"
            onClick={handleSwitchAccount}
            className="w-full text-center text-xs text-[#9EB5AC] transition-colors hover:text-[#F7F3E9]"
          >
            Sign in with a different account
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5 px-3.5 sm:px-8">
          <AuthField
            id="login-email"
            name="email"
            type="email"
            label="Email address"
            placeholder="Email address"
            autoComplete="email"
            icon={Mail}
            value={form.email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.email}
            disabled={isSubmitting}
          />

          <AuthField
            id="login-password"
            name="password"
            type="password"
            label="Password"
            placeholder="Password"
            autoComplete="current-password"
            icon={Lock}
            value={form.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.password}
            disabled={isSubmitting}
          />

          <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#B8CCC3] select-none">
              <input
                type="checkbox"
                name="rememberMe"
                checked={form.rememberMe}
                onChange={handleChange}
                className="h-3.5 w-3.5 rounded border border-[#D6AD43]/45 bg-[#0A221B] accent-[#D6AD43]"
              />
              <span>Remember me</span>
            </label>

            <Link
              to="/forgot-password"
              className="font-medium text-[#E6C35C] transition-colors hover:text-[#F5D78E]"
            >
              Forgot password?
            </Link>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-950/70 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
              <span>{displayedError}</span>
            </div>
          )}

          {uiNotice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-[#D6AD43]/40 bg-[#0D2B22]/90 px-3.5 py-2.5 text-xs leading-relaxed text-[#F5E7C4]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D6AD43]" aria-hidden="true" />
              <span>{uiNotice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || isGoogleLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] px-4 py-3 text-sm font-semibold text-[#061812] shadow-[0_8px_24px_rgba(214,173,67,0.28)] transition-all duration-200 hover:brightness-105 hover:shadow-[0_10px_28px_rgba(214,173,67,0.4)] active:scale-[0.99] disabled:opacity-65"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isSubmitting ? 'Signing In...' : 'Sign In'}</span>
          </button>

          <GoogleContinueButton
            onClick={handleGoogleClick}
            disabled={isSubmitting}
            isLoading={isGoogleLoading}
          />

          <p className="pt-2 text-center text-xs text-[#A8BEB4]">
            New to Christmas Tree Creator?{' '}
            <Link
              to="/signup"
              state={{ from: redirectTarget }}
              className="font-semibold text-[#E6C35C] transition-colors hover:text-[#F5D78E]"
            >
              Create Account
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
