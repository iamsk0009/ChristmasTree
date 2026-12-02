import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Lock,
} from 'lucide-react';
import {
  confirmPasswordResetWithCode,
  verifyPasswordResetCodeToken,
} from '../services/firebase/authService';
import AuthLayout from '../components/auth/AuthLayout';
import AuthField from '../components/auth/AuthField';
import {
  validateConfirmPassword,
  validateSignupPassword,
} from '../utils/authValidation';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode') || '';

  const [form, setForm] = useState({
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [isValidatingCode, setIsValidatingCode] = useState(Boolean(oobCode));
  const [codeError, setCodeError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    if (!oobCode) {
      setIsValidatingCode(false);
      return undefined;
    }
    setIsValidatingCode(true);
    setCodeError('');
    verifyPasswordResetCodeToken(oobCode)
      .then(() => {
        if (active) setIsValidatingCode(false);
      })
      .catch((err) => {
        if (active) {
          setCodeError(err.message || 'This password reset link is invalid or expired.');
          setIsValidatingCode(false);
        }
      });
    return () => {
      active = false;
    };
  }, [oobCode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const nextForm = { ...form, [name]: value };
    setForm(nextForm);
    if (codeError) setCodeError('');

    if (touched[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]:
          name === 'password'
            ? validateSignupPassword(value)
            : validateConfirmPassword(nextForm.password, value),
      }));
    }
    if (name === 'password' && touched.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(value, nextForm.confirmPassword),
      }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({
      ...prev,
      [name]:
        name === 'password'
          ? validateSignupPassword(value)
          : validateConfirmPassword(form.password, value),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !oobCode) return;

    const nextErrors = {
      password: validateSignupPassword(form.password),
      confirmPassword: validateConfirmPassword(form.password, form.confirmPassword),
    };
    setTouched({ password: true, confirmPassword: true });
    setErrors(nextErrors);
    setCodeError('');

    if (nextErrors.password || nextErrors.confirmPassword) return;

    setIsSubmitting(true);
    try {
      await confirmPasswordResetWithCode({
        oobCode,
        newPassword: form.password,
      });
      setResetSuccess(true);
    } catch (err) {
      setCodeError(err.message || 'Unable to update password. Please request a new link.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Set New Password"
      subtitle="Choose a strong new password for your Christmas Tree Creator account"
    >
      {isValidatingCode ? (
        <div className="flex flex-col items-center gap-3 py-6 text-xs text-[#A8BEB4]">
          <Loader2 className="h-6 w-6 animate-spin text-[#D6AD43]" />
          <span>Verifying reset link...</span>
        </div>
      ) : !oobCode || (codeError && !resetSuccess) ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-3.5 text-xs leading-relaxed text-amber-100"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D6AD43]" />
            <span>
              {codeError ||
                'To reset your password, open the password reset link sent to your email.'}
            </span>
          </div>
          <Link
            to="/forgot-password"
            className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] px-4 py-3 text-sm font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
          >
            Request a Reset Link
          </Link>
          <div className="text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E6C35C] hover:text-[#F5D78E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </Link>
          </div>
        </div>
      ) : resetSuccess ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#34D399]/35 bg-[#0A2E22]/90 px-4 py-3.5 text-xs leading-relaxed text-[#D1FAE5]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
            <span>
              Your password has been updated! You can now sign in with your new
              password.
            </span>
          </div>
          <Link
            to="/login"
            className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] px-4 py-3 text-sm font-semibold text-[#061812] shadow-lg transition-all hover:brightness-105"
          >
            Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <AuthField
            id="reset-password"
            name="password"
            type="password"
            label="New password"
            placeholder="New password"
            autoComplete="new-password"
            icon={Lock}
            value={form.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.password}
            disabled={isSubmitting}
          />

          <AuthField
            id="reset-confirm-password"
            name="confirmPassword"
            type="password"
            label="Confirm new password"
            placeholder="Confirm new password"
            autoComplete="new-password"
            icon={Lock}
            value={form.confirmPassword}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.confirmPassword}
            disabled={isSubmitting}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] px-4 py-3 text-sm font-semibold text-[#061812] shadow-[0_8px_24px_rgba(214,173,67,0.28)] transition-all duration-200 hover:brightness-105 active:scale-[0.99] disabled:opacity-65"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isSubmitting ? 'Updating Password...' : 'Update Password'}</span>
          </button>

          <div className="pt-2 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E6C35C] transition-colors hover:text-[#F5D78E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Login
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
