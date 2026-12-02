import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { sendPasswordReset } from '../services/firebase/authService';
import AuthLayout from '../components/auth/AuthLayout';
import AuthField from '../components/auth/AuthField';
import { validateEmail } from '../utils/authValidation';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [touched, setTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');

  const handleChange = (e) => {
    const value = e.target.value;
    setEmail(value);
    if (submittedEmail) setSubmittedEmail('');
    if (submitError) setSubmitError('');
    if (touched) {
      setError(validateEmail(value));
    }
  };

  const handleBlur = () => {
    setTouched(true);
    setError(validateEmail(email));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextError = validateEmail(email);
    setTouched(true);
    setError(nextError);
    setSubmitError('');

    if (nextError) {
      setSubmittedEmail('');
      return;
    }

    setIsSubmitting(true);
    try {
      await sendPasswordReset(email);
      setSubmittedEmail(email.trim());
    } catch (err) {
      setSubmittedEmail('');
      setSubmitError(err.message || 'Unable to send reset link. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset Your Password"
      subtitle="Enter your email address and we'll send password reset instructions"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <AuthField
          id="forgot-email"
          name="email"
          type="email"
          label="Email address"
          placeholder="Email address"
          autoComplete="email"
          icon={Mail}
          value={email}
          onChange={handleChange}
          onBlur={handleBlur}
          error={error}
          disabled={isSubmitting}
        />

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-950/70 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {submittedEmail && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-[#34D399]/35 bg-[#0A2E22]/90 px-3.5 py-3 text-xs leading-relaxed text-[#D1FAE5]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />
            <span>
              If an account exists for{' '}
              <strong className="font-semibold text-[#FAF7F0]">{submittedEmail}</strong>,
              a password reset link has been sent. Check your inbox and spam folder.
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E8C972] via-[#D6AD43] to-[#C29731] px-4 py-3 text-sm font-semibold text-[#061812] shadow-[0_8px_24px_rgba(214,173,67,0.28)] transition-all duration-200 hover:brightness-105 hover:shadow-[0_10px_28px_rgba(214,173,67,0.4)] active:scale-[0.99] disabled:opacity-65"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{isSubmitting ? 'Sending Link...' : 'Send Reset Link'}</span>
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
    </AuthLayout>
  );
}
