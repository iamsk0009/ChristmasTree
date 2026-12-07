import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  HelpCircle,
  Mail,
  MessageSquare,
  Send,
} from 'lucide-react';
import InfoPageLayout from '../components/layout/InfoPageLayout';
import { SITE_CONFIG } from '../config/siteConfig';

const INITIAL_FORM = {
  fullName: '',
  email: '',
  subject: '',
  message: '',
};

function validateContactForm(values) {
  const errors = {};
  const name = values.fullName.trim();
  const email = values.email.trim();
  const subject = values.subject.trim();
  const message = values.message.trim();

  if (name.length < 2) {
    errors.fullName = 'Please enter your full name (at least 2 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (subject.length < 3) {
    errors.subject = 'Please enter a subject (at least 3 characters).';
  }
  if (message.length < 10) {
    errors.message = 'Please enter a message of at least 10 characters.';
  } else if (message.length > 2000) {
    errors.message = 'Message must be 2,000 characters or fewer.';
  }

  return errors;
}

function buildMailtoHref(values) {
  const subject = encodeURIComponent(`[ChristmasTree] ${values.subject.trim()}`);
  const body = encodeURIComponent(
    `Name: ${values.fullName.trim()}\nEmail: ${values.email.trim()}\n\n${values.message.trim()}`
  );
  return `mailto:${SITE_CONFIG.supportEmail}?subject=${subject}&body=${body}`;
}

export default function ContactPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // 'idle' | 'submitting' | 'prepared' | 'error'
  const [statusMessage, setStatusMessage] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (status === 'error') {
      setStatus('idle');
      setStatusMessage('');
    }
  };

  const handleCopySupportEmail = async () => {
    try {
      await navigator.clipboard.writeText(SITE_CONFIG.supportEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validateContactForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setStatus('error');
      setStatusMessage('Please fix the highlighted fields before continuing.');
      return;
    }

    setStatus('submitting');
    setErrors({});
    setStatusMessage('');

    try {
      const mailtoUrl = buildMailtoHref(form);
      window.location.href = mailtoUrl;
      setStatus('prepared');
      setStatusMessage(
        `Your email client has been prompted with a pre-filled draft to ${SITE_CONFIG.supportEmail}. Because no automated server-side contact API is configured yet, please send the email from your mail app.`
      );
    } catch {
      setStatus('error');
      setStatusMessage(
        `Unable to open your email client automatically. Please email ${SITE_CONFIG.supportEmail} directly.`
      );
    }
  };

  return (
    <InfoPageLayout
      title="Let's Talk"
      seoTitle="Contact Us — Christmas Tree Creator"
      description="Get in touch with the Christmas Tree Creator team for support, feedback, or privacy requests."
      eyebrow="Contact"
      eyebrowIcon={MessageSquare}
      subtitle="Have a question about decorating, shared trees, sealed wishes, or your account? We would love to hear from you."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.45fr] lg:items-start">
        {/* Contact Information Column */}
        <aside className="space-y-5">
          <section className="rounded-3xl border border-[#D6AD43]/20 bg-[#071C16]/90 p-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#F7F3E9]">
              Direct Contact
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#F7F3E9]/70 sm:text-sm">
              Reach out directly by email for support questions, bug reports, or account data requests.
            </p>

            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-[#D6AD43]/20 bg-[#04110D]/80 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Support Email</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <a
                    href={`mailto:${SITE_CONFIG.supportEmail}`}
                    className="break-all text-sm font-medium text-[#F7F3E9] underline decoration-[#D6AD43]/40 underline-offset-4 transition-colors hover:text-[#D6AD43]"
                  >
                    {SITE_CONFIG.supportEmail}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopySupportEmail}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D6AD43]/30 bg-[#0B291F] px-2.5 py-1 text-[11px] font-medium text-[#D6AD43] transition-colors hover:border-[#D6AD43]"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#04110D]/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Typical Response</span>
                </div>
                <p className="mt-1.5 text-xs text-[#F7F3E9]/75">
                  {SITE_CONFIG.contact.responseWindow}
                </p>
              </div>

              <div className="rounded-2xl border border-[#F7F3E9]/10 bg-[#04110D]/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#D6AD43]">
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Creator Studio</span>
                </div>
                <a
                  href={SITE_CONFIG.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#F7F3E9]/80 transition-colors hover:text-[#D6AD43]"
                >
                  <span>equanimoustech.com</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-[#D6AD43]/20 bg-[#0B291F]/65 p-6">
            <div className="flex items-start gap-3">
              <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#D6AD43]" aria-hidden="true" />
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#F7F3E9]">
                  Looking for quick answers?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#F7F3E9]/70">
                  Check our Help Center for guides on ornaments, Shared Trees, and Christmas wishes.
                </p>
                <Link
                  to="/help"
                  className="mt-3 inline-flex items-center rounded-full border border-[#D6AD43]/40 bg-[#D6AD43]/12 px-3.5 py-1.5 text-xs font-semibold text-[#D6AD43] transition-colors hover:bg-[#D6AD43]/20"
                >
                  Browse Help Center
                </Link>
              </div>
            </div>
          </section>
        </aside>

        {/* Contact Form Column */}
        <section
          aria-labelledby="contact-form-heading"
          className="rounded-3xl border border-[#D6AD43]/20 bg-[#071C16]/90 p-6 sm:p-8"
        >
          <h2
            id="contact-form-heading"
            className="font-editorial text-2xl font-semibold text-[#F7F3E9]"
          >
            Send a Message
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#F7F3E9]/70 sm:text-sm">
            Fill out the form below to prepare an email to{' '}
            <span className="font-medium text-[#D6AD43]">{SITE_CONFIG.supportEmail}</span>.
          </p>

          {/* Honest disclosure about mailto fallback */}
          <div
            role="note"
            className="mt-4 rounded-2xl border border-[#D6AD43]/25 bg-[#04110D]/75 px-4 py-3 text-xs leading-relaxed text-[#F7F3E9]/75"
          >
            <strong className="font-semibold text-[#D6AD43]">Email client handoff:</strong>{' '}
            This static frontend does not have a server-side contact API configured yet. Submitting this form validates your message and opens your default email app with a pre-addressed draft.
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-full-name"
                  className="mb-1.5 block text-xs font-medium text-[#F7F3E9]/85"
                >
                  Full Name <span className="text-[#D6AD43]">*</span>
                </label>
                <input
                  id="contact-full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  value={form.fullName}
                  onChange={handleChange('fullName')}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? 'contact-full-name-error' : undefined}
                  placeholder="Alex Mercer"
                  className={`w-full rounded-xl border bg-[#04110D]/90 px-3.5 py-2.5 text-sm text-[#F7F3E9] placeholder-[#F7F3E9]/35 outline-none transition-colors ${
                    errors.fullName
                      ? 'border-rose-400/70 focus:border-rose-400'
                      : 'border-[#D6AD43]/25 focus:border-[#D6AD43]'
                  }`}
                />
                {errors.fullName && (
                  <p id="contact-full-name-error" className="mt-1 text-xs text-rose-300">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-1.5 block text-xs font-medium text-[#F7F3E9]/85"
                >
                  Email Address <span className="text-[#D6AD43]">*</span>
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={handleChange('email')}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'contact-email-error' : undefined}
                  placeholder="you@example.com"
                  className={`w-full rounded-xl border bg-[#04110D]/90 px-3.5 py-2.5 text-sm text-[#F7F3E9] placeholder-[#F7F3E9]/35 outline-none transition-colors ${
                    errors.email
                      ? 'border-rose-400/70 focus:border-rose-400'
                      : 'border-[#D6AD43]/25 focus:border-[#D6AD43]'
                  }`}
                />
                {errors.email && (
                  <p id="contact-email-error" className="mt-1 text-xs text-rose-300">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-subject"
                className="mb-1.5 block text-xs font-medium text-[#F7F3E9]/85"
              >
                Subject <span className="text-[#D6AD43]">*</span>
              </label>
              <input
                id="contact-subject"
                name="subject"
                type="text"
                required
                value={form.subject}
                onChange={handleChange('subject')}
                aria-invalid={Boolean(errors.subject)}
                aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                placeholder="Shared Tree invitation or studio question"
                className={`w-full rounded-xl border bg-[#04110D]/90 px-3.5 py-2.5 text-sm text-[#F7F3E9] placeholder-[#F7F3E9]/35 outline-none transition-colors ${
                  errors.subject
                    ? 'border-rose-400/70 focus:border-rose-400'
                    : 'border-[#D6AD43]/25 focus:border-[#D6AD43]'
                }`}
              />
              {errors.subject && (
                <p id="contact-subject-error" className="mt-1 text-xs text-rose-300">
                  {errors.subject}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="contact-message"
                  className="block text-xs font-medium text-[#F7F3E9]/85"
                >
                  Message <span className="text-[#D6AD43]">*</span>
                </label>
                <span className="text-[11px] text-[#F7F3E9]/45">
                  {form.message.length}/2000
                </span>
              </div>
              <textarea
                id="contact-message"
                name="message"
                rows={5}
                required
                value={form.message}
                onChange={handleChange('message')}
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'contact-message-error' : undefined}
                placeholder="Tell us how we can help..."
                className={`w-full resize-y rounded-xl border bg-[#04110D]/90 px-3.5 py-2.5 text-sm text-[#F7F3E9] placeholder-[#F7F3E9]/35 outline-none transition-colors ${
                  errors.message
                    ? 'border-rose-400/70 focus:border-rose-400'
                    : 'border-[#D6AD43]/25 focus:border-[#D6AD43]'
                }`}
              />
              {errors.message && (
                <p id="contact-message-error" className="mt-1 text-xs text-rose-300">
                  {errors.message}
                </p>
              )}
            </div>

            {status === 'error' && statusMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                <p>{statusMessage}</p>
              </div>
            )}

            {status === 'prepared' && statusMessage && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-200"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                <div>
                  <p>{statusMessage}</p>
                  <a
                    href={buildMailtoHref(form)}
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-[#D6AD43] underline underline-offset-4 hover:text-[#F5D78E]"
                  >
                    <span>Open Email Draft Again</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={status === 'submitting'}
                aria-busy={status === 'submitting'}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D6AD43] bg-[#D6AD43]/15 px-6 py-3 text-sm font-semibold text-[#D6AD43] transition-colors hover:bg-[#D6AD43]/25 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>
                  {status === 'submitting' ? 'Preparing Email Draft...' : 'Prepare Email Message'}
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </InfoPageLayout>
  );
}
