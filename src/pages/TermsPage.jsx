import { Link } from 'react-router-dom';
import { AlertTriangle, FileText } from 'lucide-react';
import InfoPageLayout from '../components/layout/InfoPageLayout';
import { SITE_CONFIG } from '../config/siteConfig';

const TERMS_SECTIONS = [
  {
    id: 'acceptance',
    title: '1. Acceptance of Terms',
    paragraphs: [
      `By accessing or using ${SITE_CONFIG.productName} (the "Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, please do not access or use the Service.`,
    ],
  },
  {
    id: 'eligibility',
    title: '2. Eligibility and Account Responsibilities',
    paragraphs: [
      'You must be legally capable of entering into these Terms under applicable law to use the Service. If you are using the Service on behalf of a group, family, or organization, you confirm that you have permission to do so.',
      'You are responsible for maintaining the confidentiality of your login credentials and for all activity that occurs under your account. Please notify us promptly if you suspect unauthorized access to your account.',
    ],
  },
  {
    id: 'accounts-auth',
    title: '3. User Accounts and Authentication',
    paragraphs: [
      'Accounts are authenticated using Firebase Authentication via email and password or Google Sign-In. Email and password accounts require email verification before accessing cloud-backed features such as creating cloud trees, joining Shared Trees, or submitting wishes.',
      'You agree to provide accurate registration information and keep your email address up to date so invitations, password resets, and security notifications can be delivered reliably.',
    ],
  },
  {
    id: 'personal-trees',
    title: '4. Personal Tree Ownership',
    paragraphs: [
      'Personal Trees you create are associated with your account (and may also be stored locally in your browser workspace). You retain control over your Personal Trees and may customize, save, or delete them at any time.',
    ],
  },
  {
    id: 'shared-trees',
    title: '5. Shared Tree Participation',
    paragraphs: [
      'Shared Trees allow a tree owner to invite friends or family to collaborate on decorating a shared 3D Christmas tree. Shared Trees are private (invite-only) by default unless the owner explicitly switches visibility to Public.',
      'When a Shared Tree is set to Public, its tree configuration, theme, and decorations become visible to other visitors on the Explore page and via its public share link. Sealed wishes on any tree remain restricted to accepted tree members and are never made public.',
    ],
  },
  {
    id: 'ugc-contributions',
    title: '6. User-Generated Content and Contributions',
    paragraphs: [
      'You retain ownership of the tree names, decoration arrangements, and holiday wish messages you submit. By posting content to a Shared Tree or Public Tree, you grant the Service and the relevant tree participants a limited license to display and render your contributions within the Service as intended.',
      'You are solely responsible for the content you submit, including ensuring that wish messages and tree titles do not violate applicable laws or third-party rights.',
    ],
  },
  {
    id: 'decoration-restrictions',
    title: '7. Decoration and Contribution Restrictions',
    paragraphs: [
      'To preserve visual balance and fair participation across Shared Trees, the Service enforces catalog and contribution rules, including a maximum of 5 items per ornament catalog type, 5 items per gift catalog type, 1 lighting setup, and 1 topper per tree, as well as a one-decoration-type-at-a-time rule per participant contribution.',
      'On Shared Trees, once a participant presses "Finish Decoration," their contribution is marked completed and locked against further edits.',
    ],
  },
  {
    id: 'invitations',
    title: '8. Invitations and Participant Responsibilities',
    paragraphs: [
      'Tree owners may invite others via direct email invitation or share link. Only invite individuals who have consented to receive an invitation. Tree owners may revoke pending invitations or remove non-owner members from a Shared Tree at any time, and non-owner members may leave a Shared Tree at any time.',
    ],
  },
  {
    id: 'acceptable-use',
    title: '9. Acceptable Use',
    paragraphs: [
      'You agree not to misuse the Service. In particular, you must not:',
    ],
    bullets: [
      'Submit unlawful, harassing, abusive, hateful, or harmful wish messages or tree names.',
      'Attempt to bypass Firebase Authentication, Firestore security rules, contribution locks, or wish unlock dates.',
      'Interfere with, overload, or disrupt the Service, its 3D studio, or underlying cloud infrastructure.',
      'Impersonate another person or misrepresent your affiliation with a group or tree.',
    ],
  },
  {
    id: 'availability',
    title: '10. Service Availability and Limitations',
    paragraphs: [
      'The Service relies on modern web technologies (including WebGL for 3D rendering) and third-party cloud infrastructure (Google Firebase). We do not guarantee uninterrupted, error-free, or permanently available access, and features may be updated, modified, or discontinued over time.',
      'To the fullest extent permitted by applicable law, the Service is provided on an "as is" and "as available" basis without warranties of any kind.',
    ],
  },
  {
    id: 'suspension',
    title: '11. Account Suspension and Termination',
    paragraphs: [
      'We reserve the right to suspend or restrict access to accounts or content that violate these Terms or threaten the security or integrity of the Service. You may stop using the Service at any time.',
    ],
  },
  {
    id: 'changes',
    title: '12. Changes to These Terms',
    paragraphs: [
      'We may update these Terms from time to time to reflect feature updates, security improvements, or legal requirements. When changes are made, we will update the Effective Date at the top of this page. Continued use of the Service after updates take effect constitutes acceptance of the revised Terms.',
    ],
  },
  {
    id: 'contact',
    title: '13. Contact Information',
    paragraphs: [
      `If you have questions about these Terms of Service, please contact us at ${SITE_CONFIG.supportEmail} or visit our Contact page.`,
    ],
  },
];

const TOC_ITEMS = TERMS_SECTIONS.map((s) => ({ id: s.id, label: s.title }));

export default function TermsPage() {
  return (
    <InfoPageLayout
      title="Terms of Service"
      seoTitle="Terms of Service — Christmas Tree Creator"
      description="Read the Terms of Service governing account use, Personal Trees, Shared Trees, decoration rules, and sealed wishes on Christmas Tree Creator."
      eyebrow="Legal"
      eyebrowIcon={FileText}
      subtitle="Clear guidelines for using Christmas Tree Creator, collaborating on Shared Trees, and sharing seasonal wishes."
      metaItems={[
        { label: 'Effective Date', value: SITE_CONFIG.legal.effectiveDate },
        { label: 'Support', value: SITE_CONFIG.supportEmail },
      ]}
      noticeBanner={
        <div
          role="note"
          className="flex items-start gap-3 rounded-2xl border border-[#D6AD43]/35 bg-[#D6AD43]/10 p-4 text-xs leading-relaxed text-[#F5D78E]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D6AD43]" aria-hidden="true" />
          <p>{SITE_CONFIG.legal.requiresLegalReviewNotice}</p>
        </div>
      }
      tocItems={TOC_ITEMS}
    >
      <div className="space-y-6">
        {TERMS_SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            aria-labelledby={`${section.id}-title`}
            className="scroll-mt-8 rounded-3xl border border-[#D6AD43]/18 bg-[#071C16]/85 p-6 sm:p-7"
          >
            <h2
              id={`${section.id}-title`}
              className="font-editorial text-2xl font-semibold text-[#F7F3E9]"
            >
              {section.title}
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-[#F7F3E9]/80">
              {section.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
              {section.bullets && (
                <ul className="list-disc space-y-1.5 pl-5 text-[#F7F3E9]/75">
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}
            </div>
            {section.id === 'contact' && (
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  to="/contact"
                  className="inline-flex items-center rounded-full border border-[#D6AD43]/45 bg-[#D6AD43]/15 px-4 py-1.5 text-xs font-semibold text-[#D6AD43] transition-colors hover:bg-[#D6AD43]/25"
                >
                  Open Contact Page
                </Link>
                <a
                  href={`mailto:${SITE_CONFIG.supportEmail}`}
                  className="inline-flex items-center rounded-full border border-[#F7F3E9]/15 bg-[#0B291F] px-4 py-1.5 text-xs font-medium text-[#F7F3E9]/85 transition-colors hover:border-[#D6AD43]/40 hover:text-[#D6AD43]"
                >
                  {SITE_CONFIG.supportEmail}
                </a>
              </div>
            )}
          </section>
        ))}
      </div>
    </InfoPageLayout>
  );
}
