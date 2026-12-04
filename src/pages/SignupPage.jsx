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
  User,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../app/hooks';
import {
  selectAuthError,
  selectAuthLoading,
  selectIsAuthenticated,
  selectPendingRedirectTo,
  setAuthError as setStoreAuthError,
  setFirebaseAuthUser,
  setPendingRedirectTo,
} from '../features/auth/authSlice';
import {
  clearSavedAuthRedirectTarget,
  getSavedAuthRedirectTarget,
  refreshCurrentUser,
  registerWithEmail,
  saveAuthRedirectTarget,
  sendVerificationEmail,
  signInWithGoogle,
} from '../services/firebase/authService';
import AuthLayout from '../components/auth/AuthLayout';
import AuthField from '../components/auth/AuthField';
import GoogleContinueButton from '../components/auth/GoogleContinueButton';
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateSignupPassword,
} from '../utils/authValidation';

export default function SignupPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const authLoading = useAppSelector(selectAuthLoading);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const storeAuthError = useAppSelector(selectAuthError);
  const pendingRedirectTo = useAppSelector(selectPendingRedirectTo);
  const savedRedirect = getSavedAuthRedirectTarget();
  const redirectTarget =
    pendingRedirectTo || location.state?.from || savedRedirect || '/my-trees';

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
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isCheckingVerify, setIsCheckingVerify] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [authError, setAuthError] = useState('');
  const [uiNotice, setUiNotice] = useState('');

  if (!authLoading && isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const validateField = (name, value, nextForm = form) => {
    if (name === 'fullName') return validateFullName(value);
    if (name === 'email') return validateEmail(value);
    if (name === 'password') return validateSignupPassword(value);
    if (name === 'confirmPassword') {
      return validateConfirmPassword(nextForm.password, value);
    }
    if (name === 'acceptTerms') {
      return value ? '' : 'Please accept the Terms and Conditions to continue.';
    }
    return '';
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const nextValue = type === 'checkbox' ? checked : value;
    const nextForm = { ...form, [name]: nextValue };
    setForm(nextForm);
    if (authError) setAuthError('');
    if (uiNotice) setUiNotice('');

    if (touched[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: validateField(name, nextValue, nextForm),
      }));
    }
    if (name === 'password' && touched.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(nextValue, nextForm.confirmPassword),
      }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value, form) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {
      fullName: validateFullName(form.fullName),
      email: validateEmail(form.email),
      password: validateSignupPassword(form.password),
      confirmPassword: validateConfirmPassword(form.password, form.confirmPassword),
      acceptTerms: form.acceptTerms
        ? ''
        : 'Please accept the Terms and Conditions to continue.',
    };
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
      acceptTerms: true,
    });
    setErrors(nextErrors);
    setAuthError('');
    setUiNotice('');

    if (Object.values(nextErrors).some(Boolean)) return;

    setIsSubmitting(true);
    try {
      const result = await registerWithEmail({
        name: form.fullName,
        email: form.email,
        password: form.password,
      });
      dispatch(setFirebaseAuthUser(result.user));
      setRegisteredEmail(result.user?.email || form.email.trim());
    } catch (err) {
      setAuthError(err.message || 'Unable to create account. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (isResending) return;
    setIsResending(true);
    setAuthError('');
    try {
      await sendVerificationEmail();
      setUiNotice('Verification email resent! Please check your inbox and spam folder.');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsResending(false);
    }
  };

  const handleCheckVerified = async () => {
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
          'Your email is not verified yet. Please click the verification link in your email first.'
        );
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsCheckingVerify(false);
    }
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
      title={registeredEmail ? 'Verify Your Email' : 'Create Your Account'}
      subtitle={
        registeredEmail
          ? 'One quick step before decorating your Christmas tree'
          : 'Join the Christmas Tree Creator community'
      }
    >
      {registeredEmail ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#D6AD43]/35 bg-[#0A221B]/90 p-4 text-xs leading-relaxed text-[#E2ECE8]">
            <p className="font-semibold text-[#F5D78E]">
              Verification link sent to {registeredEmail}
            </p>
            <p className="mt-1.5 text-[#A8BEB4]">
              Please open your inbox (and check spam) and click the Firebase
              verification link. Unverified accounts cannot access protected tree
              features.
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
            onClick={handleCheckVerified}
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
            onClick={handleResend}
            className="w-full rounded-xl border border-[#D6AD43]/35 bg-[#081E17] px-4 py-2.5 text-xs font-semibold text-[#F5D78E] transition-colors hover:bg-[#0D2B22] disabled:opacity-60"
          >
            {isResending ? 'Resending...' : 'Resend Verification Email'}
          </button>

          <p className="pt-1 text-center text-xs text-[#A8BEB4]">
            <Link
              to="/login"
              state={{ from: redirectTarget }}
              className="font-semibold text-[#E6C35C] hover:text-[#F5D78E]"
            >
              Back to Login
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-3 px-3.5 sm:px-8">
          <AuthField
            id="signup-fullname"
            name="fullName"
            type="text"
            label="Full name"
            placeholder="Full name"
            autoComplete="name"
            icon={User}
            value={form.fullName}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.fullName}
            disabled={isSubmitting}
          />

          <AuthField
            id="signup-email"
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
            id="signup-password"
            name="password"
            type="password"
            label="Password"
            placeholder="Password"
            autoComplete="new-password"
            icon={Lock}
            value={form.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.password}
            disabled={isSubmitting}
          />

          <AuthField
            id="signup-confirm-password"
            name="confirmPassword"
            type="password"
            label="Confirm password"
            placeholder="Confirm password"
            autoComplete="new-password"
            icon={Lock}
            value={form.confirmPassword}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.confirmPassword}
            disabled={isSubmitting}
          />

          <div className="space-y-1 pt-0.5">
            <label className="inline-flex cursor-pointer items-start gap-2 text-xs leading-snug text-[#B8CCC3] select-none">
              <input
                type="checkbox"
                name="acceptTerms"
                checked={form.acceptTerms}
                onChange={handleChange}
                aria-invalid={Boolean(errors.acceptTerms)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border border-[#D6AD43]/45 bg-[#0A221B] accent-[#D6AD43]"
              />
              <span>
                I agree to the{' '}
                <span className="text-[#E6C35C]">Terms &amp; Conditions</span> and{' '}
                <span className="text-[#E6C35C]">Privacy Policy</span>.
              </span>
            </label>
            {errors.acceptTerms && (
              <p role="alert" className="px-1 text-[11.5px] text-[#FDA4AF]">
                {errors.acceptTerms}
              </p>
            )}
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
            <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
          </button>

          <GoogleContinueButton
            onClick={handleGoogleClick}
            disabled={isSubmitting}
            isLoading={isGoogleLoading}
          />

          <p className="pt-2 text-center text-xs text-[#A8BEB4]">
            Already have an account?{' '}
            <Link
              to="/login"
              state={{ from: redirectTarget }}
              className="font-semibold text-[#E6C35C] transition-colors hover:text-[#F5D78E]"
            >
              Log In
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
