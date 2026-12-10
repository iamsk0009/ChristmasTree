import { Link } from 'react-router-dom';
import { AlertTriangle, Shield } from 'lucide-react';
import InfoPageLayout from '../components/layout/InfoPageLayout';
import { SITE_CONFIG } from '../config/siteConfig';

const PRIVACY_SECTIONS = [
  {
    id: 'overview',
    title: '1. Overview',
    paragraphs: [
      `This Privacy Policy explains how ${SITE_CONFIG.productName} ("we", "our", or the "Service") collects, stores, uses, and shares information when you use our 3D Christmas tree studio, shared tree collaboration tools, and sealed wishes features.`,
      'Every statement below reflects the actual Firebase Authentication, Cloud Firestore, Cloud Functions, and browser storage implementation currently used by the application.',
    ],
  },
  {
    id: 'information-collected',
    title: '2. Information We Collect',
    paragraphs: [
      'Depending on how you use the Service, the application collects and stores the following categories of information:',
    ],
    bullets: [
      'Account & Authentication Data (Firebase Authentication): Your unique user ID (UID), email address, display name, profile photo URL (if provided, such as via Google Sign-In), authentication provider ID, and email verification status.',
      'User Profile & Preferences (Cloud Firestore — users/{uid}): Your UID, display name, email address, photo URL, provider ID, bio, avatar color, and preference settings (email notification toggles, wish unlock alerts, invite alerts, default tree visibility, public Explore display preference, and reduced motion preference).',
      'Personal & Shared Tree Data (Cloud Firestore — trees/{treeId} & subcollections): Tree names, styles, themes, lighting and topper settings, ornament/gift placements (positions, rotations, scales, colors), member lists (members subcollection), contribution records (contributions and typeCounts subcollections), and timestamps.',
      'Invitations & Share Links (Cloud Firestore — invitations & shareLinks): Inviter UID, tree ID, invitee email address (lowercased), invitation token, status (pending, accepted, declined, revoked), expiration timestamp, and active share link metadata.',
      'Personal Wishes & Memories (Cloud Firestore — trees/{treeId}/wishes): Sender UID, optional sender display name or anonymous flag, ornament style ID, wish message text (3–500 characters), and unlock/reveal timestamp (December 25).',
      'In-App Notifications (Cloud Firestore — notifications): Recipient UID, actor UID and name, notification type (such as invitation or member activity), tree ID/name, read status, and creation timestamp.',
      'Local Browser Storage: Personal Tree workspace drafts, auth session persistence (browser local storage / IndexedDB), and temporary Google Sign-In redirect paths stored in sessionStorage.',
    ],
  },
  {
    id: 'how-used',
    title: '3. How Account Information Is Used',
    paragraphs: ['We use your account and tree data strictly to operate the Service:'],
    bullets: [
      'Authenticating your session, verifying your email address, and handling password resets via Firebase Authentication.',
      'Rendering your Personal Trees and Shared Trees in the 3D Studio.',
      'Matching email invitations to your verified email address and managing Shared Tree membership.',
      'Enforcing tree decoration limits and one-time contribution completion locks.',
      'Delivering in-app notifications for shared tree invitations and group activity.',
    ],
  },
  {
    id: 'shared-visibility',
    title: '4. How Shared Content Is Visible to Participants',
    paragraphs: [
      'Shared Trees are private by default (visibility: "private"). Only the tree owner and accepted members listed in the tree’s memberIds can read private tree metadata, ornaments, member records, and contributions.',
      'Sealed Wishes & Memories: Wishes are never public—even on trees published to Public. Only accepted members (and the owner) of that specific tree can read wishes, and Firestore security rules block non-senders from reading another member’s wish until its reveal instant at 00:00 UTC on December 25. Wishes created after that year’s reveal are scheduled for the next December 25. Before the reveal instant, only the sender can read their own wish.',
    ],
  },
  {
    id: 'public-publishing',
    title: '5. How Public Publishing Works',
    paragraphs: [
      'Tree owners can choose to set a tree’s visibility to "public" (for example, to showcase it on the Explore page). When a tree is set to Public:',
    ],
    bullets: [
      'The tree document, its ornaments, contributions, and typeCounts become readable by any visitor, including unauthenticated visitors on the Explore page and shared tree view.',
      'The members subcollection remains restricted to accepted tree members.',
      'The wishes subcollection remains strictly restricted to verified, accepted tree members and is never exposed publicly.',
    ],
  },
  {
    id: 'third-parties',
    title: '6. Third-Party Services and Tracking',
    paragraphs: [
      'The Service uses the following third-party services:',
    ],
    bullets: [
      'Google Firebase (Authentication, Cloud Firestore, and Cloud Functions) to provide login, database storage, and server-side transactional contribution handling.',
      'Google Fonts (fonts.googleapis.com / fonts.gstatic.com) to load the Cormorant Garamond and Plus Jakarta Sans typefaces.',
      'No Analytics or Ad Tracking Active: Although a measurement ID placeholder exists in the environment configuration template, Firebase Analytics (getAnalytics) and third-party advertising or behavioral tracking scripts are not initialized or used in the application.',
    ],
  },
  {
    id: 'security',
    title: '7. How Information Is Protected',
    paragraphs: [
      'Traffic between your browser and Firebase services is transmitted over HTTPS/TLS. Access to Cloud Firestore documents is governed by Firebase Authentication (including email verification checks for cloud writes) and Firestore Security Rules.',
      'Important Transparency Note: User-generated content such as tree names, ornament configurations, and wish messages is stored in Cloud Firestore without application-layer end-to-end encryption. Do not include sensitive personal, financial, or confidential information in wish messages or tree titles.',
    ],
  },
  {
    id: 'retention-deletion',
    title: '8. Data Retention, Deletion & Known Gaps',
    paragraphs: [
      'We aim to be transparent about what you can delete yourself today and where manual support is currently required:',
    ],
    bullets: [
      'Deleting Trees & Wishes: Tree owners can delete their Personal Trees and Shared Trees (along with associated ornaments, members, wishes, contributions, and share links) directly in the app. Wish senders and tree owners can also delete individual wishes.',
      'Account & Profile Deletion Gap: Self-service account deletion and user profile deletion are not currently implemented in the application interface, and Firestore security rules currently disallow client-side deletion of users/{uid} profile documents and notifications/{notificationId} documents.',
      'Requesting Account Removal: If you want your Firebase Authentication account or Firestore user profile data removed, please contact us using the support email or Contact page so an administrator can process your request.',
    ],
  },
  {
    id: 'choices',
    title: '9. Your Privacy Choices',
    paragraphs: ['You can control your privacy within the Service in several ways:'],
    bullets: [
      'Keep your trees set to "Private (Invite Only)" in Settings or when creating a tree.',
      'Adjust your Settings preferences, including default tree visibility and whether your display name is shown on public trees.',
      'Leave any Shared Tree you no longer wish to participate in, or revoke pending invitations you sent.',
      'Clear your browser’s local storage to remove locally cached Personal Tree workspace data.',
    ],
  },
  {
    id: 'contact',
    title: '10. Contact Information',
    paragraphs: [
      `If you have questions about this Privacy Policy or wish to request account or profile data deletion, please email us at ${SITE_CONFIG.supportEmail} or use our Contact page.`,
    ],
  },
];

const TOC_ITEMS = PRIVACY_SECTIONS.map((s) => ({ id: s.id, label: s.title }));

export default function PrivacyPage() {
  return (
    <InfoPageLayout
      title="Privacy Policy"
      seoTitle="Privacy Policy — Christmas Tree Creator"
      description="Learn how Christmas Tree Creator collects, stores, and protects account, tree, ornament, invitation, and sealed wish data using Firebase."
      eyebrow="Privacy"
      eyebrowIcon={Shield}
      subtitle="A transparent look at what data Christmas Tree Creator collects, how Firebase Authentication and Cloud Firestore store it, and your privacy controls."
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
        {PRIVACY_SECTIONS.map((section) => (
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
                <ul className="list-disc space-y-2 pl-5 text-[#F7F3E9]/75">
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
